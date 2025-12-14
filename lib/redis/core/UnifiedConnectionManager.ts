/**
 * Unified Redis Connection Manager
 * 
 * A single, thread-safe connection manager that handles all Redis connections.
 * Implements the Singleton pattern with proper mutex protection to prevent
 * race conditions during initialization.
 * 
 * Features:
 * - Thread-safe connection initialization with mutex
 * - Separate connections for general use and BullMQ
 * - Automatic health monitoring
 * - Graceful shutdown handling
 * - Connection state management
 * - Security: credential masking, TLS configuration
 * 
 * @module lib/redis/core/UnifiedConnectionManager
 */

// Server-only validation
if (typeof window !== 'undefined') {
  throw new Error('Redis connection manager can only be used on the server');
}

import Redis from 'ioredis';
import type { RedisOptions } from 'ioredis';
import { Mutex } from './Mutex';
import { ConnectionState, type ConnectionStatus } from './ConnectionState';
import { redisConfig, createRedisOptions, createRedisOptionsForBullMQ } from '../config';
import { REDIS_CONSTANTS } from '../constants';
import { createErrorContext, getTroubleshootingTip } from '../errors';

/**
 * Connection type enumeration
 */
export type ConnectionType = 'general' | 'bullmq';

/**
 * Connection health result
 */
export interface ConnectionHealth {
  healthy: boolean;
  latency?: number;
  error?: string;
  state: ConnectionState;
}

/**
 * Connection event callbacks
 */
export interface ConnectionEventCallbacks {
  onReady?: (type: ConnectionType) => void;
  onError?: (type: ConnectionType, error: Error) => void;
  onClose?: (type: ConnectionType) => void;
  onReconnecting?: (type: ConnectionType, attempt: number) => void;
}

/**
 * Internal connection entry
 */
interface ConnectionEntry {
  connection: Redis;
  state: ConnectionState;
  healthCheckTimer: NodeJS.Timeout | null;
  type: ConnectionType;
}

/**
 * Unified Connection Manager
 * 
 * Manages all Redis connections in the application with proper
 * synchronization and lifecycle management.
 */
class UnifiedConnectionManager {
  // Connections map
  private connections: Map<ConnectionType, ConnectionEntry> = new Map();
  
  // Mutex for thread-safe initialization
  private initMutex: Mutex = new Mutex();
  
  // Initialization promises (for deduplication)
  private initPromises: Map<ConnectionType, Promise<Redis>> = new Map();
  
  // Shutdown state
  private isShuttingDown = false;
  private shutdownHandlersRegistered = false;
  
  // Event callbacks
  private eventCallbacks: ConnectionEventCallbacks = {};
  
  // Logger prefix
  private readonly logPrefix = '[Redis]';

  /**
   * Get or create a Redis connection
   * 
   * @param type - Connection type (general or bullmq)
   * @returns Promise resolving to Redis connection
   */
  async getConnection(type: ConnectionType = 'general'): Promise<Redis> {
    // Fast path: return existing ready connection
    const entry = this.connections.get(type);
    if (entry && entry.state.isUsable() && entry.connection.status === 'ready') {
      return entry.connection;
    }

    // Check if initialization is already in progress
    const existingPromise = this.initPromises.get(type);
    if (existingPromise) {
      return existingPromise;
    }

    // Use mutex to prevent race conditions during initialization
    return this.initMutex.withLock(async () => {
      // Double-check after acquiring lock
      const entryAfterLock = this.connections.get(type);
      if (entryAfterLock && entryAfterLock.state.isUsable() && entryAfterLock.connection.status === 'ready') {
        return entryAfterLock.connection;
      }

      // Check again for in-progress initialization (could have started while waiting for lock)
      const existingPromiseAfterLock = this.initPromises.get(type);
      if (existingPromiseAfterLock) {
        return existingPromiseAfterLock;
      }

      // Create initialization promise
      const initPromise = this.initializeConnection(type);
      this.initPromises.set(type, initPromise);

      try {
        const connection = await initPromise;
        return connection;
      } finally {
        // Clear the promise after completion (success or failure)
        this.initPromises.delete(type);
      }
    });
  }

  /**
   * Get connection synchronously (throws if not ready)
   * 
   * @param type - Connection type
   * @returns Redis connection (must be already initialized)
   */
  getConnectionSync(type: ConnectionType = 'general'): Redis {
    const entry = this.connections.get(type);
    if (!entry || !entry.state.isUsable()) {
      throw new Error(
        `Redis ${type} connection not ready. Use getConnection() for async initialization.`
      );
    }
    return entry.connection;
  }

  /**
   * Initialize a new connection
   */
  private async initializeConnection(type: ConnectionType): Promise<Redis> {
    if (this.isShuttingDown) {
      throw new Error('Cannot create connection during shutdown');
    }

    this.log('info', `Initializing ${type} connection...`);

    // Close existing connection if any
    const existing = this.connections.get(type);
    if (existing) {
      await this.closeConnectionEntry(existing);
    }

    // Create new connection
    const connection = this.createConnection(type);
    const entry: ConnectionEntry = {
      connection,
      state: ConnectionState.initial().withStatus('connecting'),
      healthCheckTimer: null,
      type,
    };

    // Set up event handlers
    this.setupEventHandlers(entry);

    // Store entry
    this.connections.set(type, entry);

    // Wait for connection to be ready
    await this.waitForReady(entry);

    // Update state to ready
    entry.state = entry.state.withStatus('ready');

    // Start health monitoring
    this.startHealthMonitoring(entry);

    // Register shutdown handlers once
    if (!this.shutdownHandlersRegistered) {
      this.registerShutdownHandlers();
      this.shutdownHandlersRegistered = true;
    }

    this.log('info', `${type} connection established`);

    return connection;
  }

  /**
   * Create a new Redis connection instance
   */
  private createConnection(type: ConnectionType): Redis {
    const options = type === 'bullmq' 
      ? createRedisOptionsForBullMQ() 
      : createRedisOptions();

    // Add enhanced options for reliability
    const enhancedOptions: RedisOptions = {
      ...options,
      // Enable auto-reconnect
      enableOfflineQueue: true,
      // Add lazyConnect to prevent immediate connection
      lazyConnect: false,
    };

    let connection: Redis;

    if (redisConfig.url) {
      const maskedUrl = this.maskCredentials(redisConfig.url);
      this.log('debug', `Creating ${type} connection via URL: ${maskedUrl}`);
      connection = new Redis(redisConfig.url, enhancedOptions);
    } else {
      this.log('debug', `Creating ${type} connection: ${redisConfig.host}:${redisConfig.port}`);
      connection = new Redis(enhancedOptions);
    }

    return connection;
  }

  /**
   * Set up event handlers for a connection
   */
  private setupEventHandlers(entry: ConnectionEntry): void {
    const { connection, type } = entry;

    connection.on('connect', () => {
      entry.state = entry.state.withStatus('connecting');
      this.log('debug', `${type}: connecting...`);
    });

    connection.on('ready', () => {
      entry.state = entry.state.withStatus('ready');
      this.log('info', `${type}: ready`);
      this.eventCallbacks.onReady?.(type);
    });

    connection.on('error', (err: Error) => {
      entry.state = entry.state.withError(err);
      
      const context = createErrorContext(err);
      this.log('error', `${type}: error`, context);

      const tip = getTroubleshootingTip(err, {
        host: redisConfig.host,
        port: redisConfig.port,
      });
      if (tip) {
        this.log('info', `Tip: ${tip}`);
      }

      this.eventCallbacks.onError?.(type, err);
    });

    connection.on('close', () => {
      if (!this.isShuttingDown) {
        entry.state = entry.state.withStatus('closed');
        this.log('warn', `${type}: closed`);
        this.eventCallbacks.onClose?.(type);
      }
    });

    connection.on('reconnecting', (delay: number) => {
      entry.state = entry.state.withReconnect();
      this.log('info', `${type}: reconnecting (attempt ${entry.state.reconnectCount}, delay: ${delay}ms)`);
      this.eventCallbacks.onReconnecting?.(type, entry.state.reconnectCount);
    });

    connection.on('end', () => {
      if (!this.isShuttingDown) {
        entry.state = entry.state.withStatus('closed');
        this.log('warn', `${type}: ended`);
      }
    });
  }

  /**
   * Wait for connection to be ready with timeout
   */
  private async waitForReady(
    entry: ConnectionEntry,
    timeoutMs: number = REDIS_CONSTANTS.DEFAULT_WAIT_FOR_READY_TIMEOUT_MS
  ): Promise<void> {
    const { connection, type } = entry;

    // Already ready
    if (connection.status === 'ready') {
      return;
    }

    // Terminal states
    if (connection.status === 'end' || connection.status === 'close') {
      throw new Error(`${type} connection is ${connection.status}`);
    }

    return new Promise((resolve, reject) => {
      let resolved = false;
      let pollTimer: NodeJS.Timeout | null = null;

      const timeout = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          cleanup();
          reject(new Error(
            `${type} connection timeout after ${timeoutMs}ms (status: ${connection.status})`
          ));
        }
      }, timeoutMs);

      const onReady = () => {
        if (!resolved) {
          resolved = true;
          cleanup();
          resolve();
        }
      };

      const onError = (err: Error) => {
        if (!resolved) {
          resolved = true;
          cleanup();
          reject(err);
        }
      };

      // Poll status as fallback (some events may not fire)
      const pollStatus = () => {
        if (resolved) return;

        if (connection.status === 'ready') {
          onReady();
          return;
        }

        if (connection.status === 'end' || connection.status === 'close') {
          onError(new Error(`${type} connection is ${connection.status}`));
          return;
        }

        pollTimer = setTimeout(pollStatus, 100);
      };

      const cleanup = () => {
        clearTimeout(timeout);
        if (pollTimer) clearTimeout(pollTimer);
        try {
          connection.removeListener('ready', onReady);
          connection.removeListener('error', onError);
        } catch {
          // Ignore cleanup errors
        }
      };

      connection.once('ready', onReady);
      connection.once('error', onError);
      pollTimer = setTimeout(pollStatus, 100);
    });
  }

  /**
   * Start health monitoring for a connection
   */
  private startHealthMonitoring(entry: ConnectionEntry): void {
    if (entry.healthCheckTimer) {
      return;
    }

    entry.healthCheckTimer = setInterval(async () => {
      try {
        await this.checkConnectionHealth(entry);
      } catch (error) {
        this.log('error', `Health check failed for ${entry.type}`, { error });
      }
    }, REDIS_CONSTANTS.HEALTH_CHECK_INTERVAL_MS);
  }

  /**
   * Stop health monitoring for a connection
   */
  private stopHealthMonitoring(entry: ConnectionEntry): void {
    if (entry.healthCheckTimer) {
      clearInterval(entry.healthCheckTimer);
      entry.healthCheckTimer = null;
    }
  }

  /**
   * Check health of a connection
   */
  private async checkConnectionHealth(entry: ConnectionEntry): Promise<ConnectionHealth> {
    const { connection, state, type } = entry;

    if (connection.status !== 'ready') {
      return {
        healthy: false,
        error: `Connection status: ${connection.status}`,
        state,
      };
    }

    try {
      const start = Date.now();
      const result = await connection.ping();
      const latency = Date.now() - start;

      if (result === 'PONG') {
        return { healthy: true, latency, state };
      }

      return {
        healthy: false,
        error: 'Unexpected PING response',
        latency,
        state,
      };
    } catch (error) {
      return {
        healthy: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        state,
      };
    }
  }

  /**
   * Get health for a specific connection type
   */
  async getHealth(type: ConnectionType = 'general'): Promise<ConnectionHealth> {
    const entry = this.connections.get(type);
    if (!entry) {
      return {
        healthy: false,
        error: 'Connection not initialized',
        state: ConnectionState.initial(),
      };
    }
    return this.checkConnectionHealth(entry);
  }

  /**
   * Get state for a specific connection type
   */
  getState(type: ConnectionType = 'general'): ConnectionState {
    const entry = this.connections.get(type);
    return entry?.state ?? ConnectionState.initial();
  }

  /**
   * Check if connection is ready
   */
  isReady(type: ConnectionType = 'general'): boolean {
    const entry = this.connections.get(type);
    return entry?.state.isUsable() && entry.connection.status === 'ready' || false;
  }

  /**
   * Register shutdown handlers
   */
  private registerShutdownHandlers(): void {
    const signals: NodeJS.Signals[] = ['SIGTERM', 'SIGINT'];

    for (const signal of signals) {
      process.on(signal, async () => {
        this.log('info', `Received ${signal}, initiating shutdown...`);
        await this.shutdown();
      });
    }

    // Handle uncaught errors
    process.on('uncaughtException', (error) => {
      this.log('error', 'Uncaught exception', { error: error.message });
    });
  }

  /**
   * Close a connection entry
   */
  private async closeConnectionEntry(entry: ConnectionEntry): Promise<void> {
    this.stopHealthMonitoring(entry);

    try {
      await entry.connection.quit();
      entry.state = entry.state.withStatus('closed');
    } catch (error) {
      this.log('warn', `Error during quit for ${entry.type}, forcing disconnect`);
      entry.connection.disconnect();
      entry.state = entry.state.withStatus('closed');
    }
  }

  /**
   * Close a specific connection type
   */
  async close(type: ConnectionType): Promise<void> {
    const entry = this.connections.get(type);
    if (!entry) return;

    this.log('info', `Closing ${type} connection...`);
    await this.closeConnectionEntry(entry);
    this.connections.delete(type);
    this.log('info', `${type} connection closed`);
  }

  /**
   * Shutdown all connections
   */
  async shutdown(): Promise<void> {
    if (this.isShuttingDown) {
      return;
    }

    this.isShuttingDown = true;
    this.log('info', 'Shutting down all connections...');

    const closePromises = Array.from(this.connections.keys()).map((type) =>
      this.close(type)
    );

    await Promise.allSettled(closePromises);
    this.connections.clear();
    this.initPromises.clear();

    this.log('info', 'All connections closed');
  }

  /**
   * Set event callbacks
   */
  setEventCallbacks(callbacks: ConnectionEventCallbacks): void {
    this.eventCallbacks = { ...this.eventCallbacks, ...callbacks };
  }

  /**
   * Reset manager (for testing)
   * @internal
   */
  async reset(): Promise<void> {
    await this.shutdown();
    this.isShuttingDown = false;
    this.shutdownHandlersRegistered = false;
    this.eventCallbacks = {};
  }

  /**
   * Mask credentials in URL for logging
   */
  private maskCredentials(url: string): string {
    return url.replace(/:[^:@]+@/, ':****@');
  }

  /**
   * Logging helper
   */
  private log(
    level: 'debug' | 'info' | 'warn' | 'error',
    message: string,
    context?: Record<string, unknown>
  ): void {
    const formattedMessage = `${this.logPrefix} ${message}`;
    
    switch (level) {
      case 'debug':
        if (process.env.NODE_ENV === 'development') {
          console.debug(formattedMessage, context ?? '');
        }
        break;
      case 'info':
        console.log(`✅ ${formattedMessage}`, context ?? '');
        break;
      case 'warn':
        console.warn(`⚠️ ${formattedMessage}`, context ?? '');
        break;
      case 'error':
        console.error(`❌ ${formattedMessage}`, context ?? '');
        break;
    }
  }
}

// Singleton instance
const connectionManager = new UnifiedConnectionManager();

// ============================================================================
// Public API
// ============================================================================

/**
 * Get Redis connection (async, recommended)
 * Creates connection if it doesn't exist
 * 
 * @param type - Connection type ('general' or 'bullmq')
 * @returns Promise resolving to Redis connection
 */
export async function getConnectionAsync(
  type: ConnectionType = 'general'
): Promise<Redis> {
  return connectionManager.getConnection(type);
}

/**
 * Get Redis connection (sync, must be already initialized)
 * 
 * @param type - Connection type
 * @throws Error if connection not ready
 */
export function getConnectionSync(type: ConnectionType = 'general'): Redis {
  return connectionManager.getConnectionSync(type);
}

/**
 * Get connection health
 */
export async function getConnectionHealth(
  type: ConnectionType = 'general'
): Promise<ConnectionHealth> {
  return connectionManager.getHealth(type);
}

/**
 * Get connection state
 */
export function getConnectionState(
  type: ConnectionType = 'general'
): ConnectionState {
  return connectionManager.getState(type);
}

/**
 * Check if connection is ready
 */
export function isConnectionReady(type: ConnectionType = 'general'): boolean {
  return connectionManager.isReady(type);
}

/**
 * Close a specific connection
 */
export async function closeConnection(type: ConnectionType): Promise<void> {
  await connectionManager.close(type);
}

/**
 * Shutdown all connections
 */
export async function shutdownConnections(): Promise<void> {
  await connectionManager.shutdown();
}

/**
 * Set event callbacks
 */
export function setConnectionEventCallbacks(
  callbacks: ConnectionEventCallbacks
): void {
  connectionManager.setEventCallbacks(callbacks);
}

/**
 * Reset manager (for testing)
 * @internal
 */
export async function resetConnectionManager(): Promise<void> {
  await connectionManager.reset();
}

// ============================================================================
// Convenience exports for backward compatibility
// ============================================================================

/**
 * Get general Redis connection (async)
 */
export async function getRedisConnectionAsync(): Promise<Redis> {
  return getConnectionAsync('general');
}

/**
 * Get BullMQ Redis connection (async)
 */
export async function getBullMQConnectionAsync(): Promise<Redis> {
  return getConnectionAsync('bullmq');
}

/**
 * Get general Redis connection (sync)
 */
export function getRedisConnectionSync(): Redis {
  return getConnectionSync('general');
}

/**
 * Get BullMQ Redis connection (sync)
 */
export function getBullMQConnectionSync(): Redis {
  return getConnectionSync('bullmq');
}

