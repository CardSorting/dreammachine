/**
 * Unified Redis Connection Manager
 * 
 * A single, thread-safe connection manager that handles all Redis connections.
 * Implements the Singleton pattern with proper mutex protection to prevent
 * race conditions during initialization.
 * 
 * Features:
 * - Thread-safe connection initialization with mutex and promise deduplication
 * - Circuit breaker pattern to prevent connection storms
 * - Exponential backoff for reconnection attempts
 * - Separate connections for general use and BullMQ
 * - Automatic health monitoring
 * - Graceful shutdown handling with deduplication
 * - Connection state management
 * - Security: credential masking, TLS configuration, connection limits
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
 * Circuit breaker state
 */
interface CircuitBreakerState {
  failures: number;
  lastFailureTime: number | null;
  isOpen: boolean;
  nextAttemptTime: number | null;
}

/**
 * Internal connection entry
 */
interface ConnectionEntry {
  connection: Redis;
  state: ConnectionState;
  healthCheckTimer: NodeJS.Timeout | null;
  type: ConnectionType;
  circuitBreaker: CircuitBreakerState;
  consecutiveFailures: number;
  lastConnectionAttempt: number | null;
}

/**
 * Circuit breaker configuration
 */
const CIRCUIT_BREAKER_CONFIG = {
  // Open circuit after this many consecutive failures
  FAILURE_THRESHOLD: 5,
  // Time in ms before attempting to reconnect after circuit opens
  HALF_OPEN_TIMEOUT_MS: 30000,
  // Max consecutive failures before backoff kicks in
  MAX_CONSECUTIVE_FAILURES: 10,
  // Initial backoff delay in ms
  INITIAL_BACKOFF_MS: 1000,
  // Max backoff delay in ms
  MAX_BACKOFF_MS: 60000,
  // Backoff multiplier
  BACKOFF_MULTIPLIER: 2,
} as const;

/**
 * Unified Connection Manager
 * 
 * Manages all Redis connections in the application with proper
 * synchronization and lifecycle management.
 */
class UnifiedConnectionManager {
  // Connections map
  private connections: Map<ConnectionType, ConnectionEntry> = new Map();
  
  // Mutex for thread-safe initialization (one per connection type)
  private initMutexes: Map<ConnectionType, Mutex> = new Map([
    ['general', new Mutex()],
    ['bullmq', new Mutex()],
  ]);
  
  // Initialization promises (for deduplication)
  private initPromises: Map<ConnectionType, Promise<Redis>> = new Map();
  
  // Shutdown state
  private isShuttingDown = false;
  private shutdownHandlersRegistered = false;
  private shutdownPromise: Promise<void> | null = null;
  
  // Event callbacks
  private eventCallbacks: ConnectionEventCallbacks = {};
  
  // Logger prefix
  private readonly logPrefix = '[Redis]';
  
  // Connection attempt limits and security
  private readonly MAX_CONCURRENT_INITIALIZATIONS = 1;
  private readonly MAX_CONNECTIONS_PER_TYPE = 1; // Only one connection per type allowed
  private activeInitializations = new Set<ConnectionType>();
  
  // Security: Track connection attempts to prevent abuse (sliding window)
  private connectionAttemptTimestamps = new Map<ConnectionType, number[]>();
  private readonly MAX_CONNECTION_ATTEMPTS_PER_MINUTE = 10;
  private readonly CONNECTION_ATTEMPT_WINDOW_MS = 60000; // 1 minute
  
  // Reconnection loop prevention: track last successful connection time
  private lastSuccessfulConnection = new Map<ConnectionType, number>();
  private readonly MIN_TIME_BETWEEN_RECONNECTIONS_MS = 5000; // 5 seconds minimum between reconnections

  /**
   * Get or create a Redis connection
   * 
   * @param type - Connection type (general or bullmq)
   * @returns Promise resolving to Redis connection
   */
  async getConnection(type: ConnectionType = 'general'): Promise<Redis> {
    // Prevent connection attempts during shutdown
    if (this.isShuttingDown) {
      throw new Error(`Cannot create ${type} connection during shutdown`);
    }

    // Fast path: return existing ready connection
    const entry = this.connections.get(type);
    if (entry && entry.state.isUsable() && entry.connection.status === 'ready') {
      // Reset circuit breaker on successful access
      this.resetCircuitBreaker(entry);
      return entry.connection;
    }

    // Check circuit breaker
    if (entry && this.isCircuitBreakerOpen(entry)) {
      const timeUntilRetry = entry.circuitBreaker.nextAttemptTime 
        ? Math.max(0, entry.circuitBreaker.nextAttemptTime - Date.now())
        : 0;
      if (timeUntilRetry > 0) {
        throw new Error(
          `Circuit breaker is OPEN for ${type} connection. Retry after ${Math.ceil(timeUntilRetry / 1000)}s`
        );
      }
      // Attempt to half-open the circuit
      entry.circuitBreaker.isOpen = false;
    }

    // Check if initialization is already in progress (outside mutex for fast path)
    const existingPromise = this.initPromises.get(type);
    if (existingPromise) {
      return existingPromise;
    }

    // Get type-specific mutex to allow parallel initialization of different types
    const mutex = this.initMutexes.get(type) || new Mutex();

    // Use mutex to prevent race conditions during initialization
    return mutex.withLock(async () => {
      // Double-check after acquiring lock (another caller may have initialized)
      const entryAfterLock = this.connections.get(type);
      if (entryAfterLock && entryAfterLock.state.isUsable() && entryAfterLock.connection.status === 'ready') {
        this.resetCircuitBreaker(entryAfterLock);
        return entryAfterLock.connection;
      }

      // Check again for in-progress initialization (could have started while waiting for lock)
      const existingPromiseAfterLock = this.initPromises.get(type);
      if (existingPromiseAfterLock) {
        return existingPromiseAfterLock;
      }

      // Prevent concurrent initializations of the same type
      if (this.activeInitializations.has(type)) {
        // This shouldn't happen due to mutex, but add safety check
        throw new Error(`${type} connection initialization already in progress`);
      }

      this.activeInitializations.add(type);

      // Create initialization promise with error handling
      const initPromise = this.initializeConnection(type)
        .catch((error) => {
          // Track failures for circuit breaker
          // Entry is guaranteed to exist because initializeConnection stores it before waitForReady
          const entry = this.connections.get(type);
          if (entry) {
            this.recordFailure(entry);
          } else {
            // Edge case: if entry doesn't exist, log but don't fail
            this.log('warn', `Failed to record failure for ${type}: entry not found`);
          }
          throw error;
        })
        .finally(() => {
          this.activeInitializations.delete(type);
        });

      this.initPromises.set(type, initPromise);

      try {
        const connection = await initPromise;
      // Success - reset circuit breaker and rate limit counter
      const successEntry = this.connections.get(type);
      if (successEntry) {
        this.resetCircuitBreaker(successEntry);
        this.resetConnectionAttemptCounter(type);
      }
      return connection;
      } catch (error) {
        // Re-throw after cleanup
        throw error;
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
    
    // Validate entry exists and is usable
    if (!entry) {
      throw new Error(
        `Redis ${type} connection not initialized. Use getConnection() for async initialization.`
      );
    }
    
    // Validate connection state
    if (!entry.state.isUsable()) {
      const stateInfo = entry.state.toJSON();
      throw new Error(
        `Redis ${type} connection not ready (status: ${entry.state.status}). Use getConnection() for async initialization.`
      );
    }
    
    // Validate actual connection status
    if (entry.connection.status !== 'ready') {
      throw new Error(
        `Redis ${type} connection status is ${entry.connection.status}, expected 'ready'. Use getConnection() for async initialization.`
      );
    }
    
    // All validations passed
    return entry.connection;
  }

  /**
   * Initialize a new connection with exponential backoff
   * 
   * RACE CONDITION PREVENTION:
   * - Uses mutex to prevent concurrent initializations
   * - Checks shutdown state before and during initialization
   * - Validates connection state before creating new connection
   */
  private async initializeConnection(type: ConnectionType): Promise<Redis> {
    if (this.isShuttingDown) {
      throw new Error('Cannot create connection during shutdown');
    }

    // Check rate limit before attempting connection (security)
    if (!this.checkConnectionAttemptRateLimit(type)) {
      throw new Error(
        `Connection attempt rate limit exceeded for ${type}. Please wait before retrying.`
      );
    }

    const entry = this.connections.get(type);
    
    // Prevent initialization if circuit breaker is open
    if (entry && this.isCircuitBreakerOpen(entry)) {
      const timeUntilRetry = entry.circuitBreaker.nextAttemptTime 
        ? Math.max(0, entry.circuitBreaker.nextAttemptTime - Date.now())
        : 0;
      if (timeUntilRetry > 0) {
        throw new Error(
          `Circuit breaker is OPEN for ${type} connection. Retry after ${Math.ceil(timeUntilRetry / 1000)}s`
        );
      }
    }

    const backoffDelay = this.calculateBackoffDelay(entry);
    
    if (backoffDelay > 0) {
      this.log('info', `Waiting ${backoffDelay}ms before ${type} connection attempt (backoff)`);
      await this.sleep(backoffDelay);
      
      // Check shutdown state again after backoff
      if (this.isShuttingDown) {
        throw new Error('Cannot create connection during shutdown');
      }
    }

    this.log('info', `Initializing ${type} connection...`);

    // Close existing connection if any (with proper cleanup)
    const existing = this.connections.get(type);
    if (existing) {
      // Only close if it's not already in a usable state
      if (!existing.state.isUsable() || existing.connection.status !== 'ready') {
        await this.closeConnectionEntry(existing, false);
      } else {
        // Connection is already usable, return it instead of recreating
        this.log('debug', `${type} connection already usable, reusing existing connection`);
        this.resetCircuitBreaker(existing);
        return existing.connection;
      }
    }

    // Create new connection
    const connection = this.createConnection(type);
    const now = Date.now();
    const newEntry: ConnectionEntry = {
      connection,
      state: ConnectionState.initial().withStatus('connecting'),
      healthCheckTimer: null,
      type,
      circuitBreaker: {
        failures: 0,
        lastFailureTime: null,
        isOpen: false,
        nextAttemptTime: null,
      },
      consecutiveFailures: entry?.consecutiveFailures || 0,
      lastConnectionAttempt: now,
    };

    // Set up event handlers
    this.setupEventHandlers(newEntry);

    // Store entry before waiting for ready (allows error tracking)
    this.connections.set(type, newEntry);

    try {
      // Wait for connection to be ready with timeout
      await this.waitForReady(newEntry);

      // Update state to ready
      newEntry.state = newEntry.state.withStatus('ready');
      newEntry.consecutiveFailures = 0;
      this.resetCircuitBreaker(newEntry);
      
      // Track successful connection time (for reconnection loop prevention)
      this.lastSuccessfulConnection.set(type, Date.now());

      // Start health monitoring
      this.startHealthMonitoring(newEntry);

      // Register shutdown handlers once (with deduplication)
      if (!this.shutdownHandlersRegistered) {
        this.registerShutdownHandlers();
        this.shutdownHandlersRegistered = true;
      }

      this.log('info', `${type} connection established`);

      return connection;
    } catch (error) {
      // Connection failed - update failure tracking
      // Entry is guaranteed to exist because we stored it before waitForReady
      newEntry.consecutiveFailures = (entry?.consecutiveFailures || 0) + 1;
      newEntry.circuitBreaker.failures++;
      newEntry.circuitBreaker.lastFailureTime = Date.now();
      
      // Check if we should open circuit breaker
      if (newEntry.consecutiveFailures >= CIRCUIT_BREAKER_CONFIG.FAILURE_THRESHOLD) {
        this.openCircuitBreaker(newEntry);
      }

      // Update state to error
      const errorObj = error instanceof Error ? error : new Error(String(error));
      newEntry.state = newEntry.state.withError(errorObj);
      
      // Log error with context
      this.log('error', `${type} connection initialization failed`, {
        error: errorObj.message,
        consecutiveFailures: newEntry.consecutiveFailures,
        circuitBreakerOpen: newEntry.circuitBreaker.isOpen,
      });

      throw error;
    }
  }

  /**
   * Create a new Redis connection instance
   * Validates configuration before creating connection
   */
  private createConnection(type: ConnectionType): Redis {
    // Validate configuration before creating connection
    if (!redisConfig.host && !redisConfig.url) {
      throw new Error(
        `Cannot create ${type} connection: REDIS_URL or REDIS_HOST must be configured`
      );
    }

    const options = type === 'bullmq' 
      ? createRedisOptionsForBullMQ() 
      : createRedisOptions();

    // Add enhanced options for reliability and security
    const enhancedOptions: RedisOptions = {
      ...options,
      // Enable auto-reconnect
      enableOfflineQueue: true,
      // Connect immediately (not lazy)
      lazyConnect: false,
      // Additional security: limit retry attempts (BullMQ uses null)
      maxRetriesPerRequest: type === 'bullmq' ? null : (options.maxRetriesPerRequest ?? 3),
    };

    let connection: Redis;

    try {
      if (redisConfig.url) {
        const maskedUrl = this.maskCredentials(redisConfig.url);
        this.log('debug', `Creating ${type} connection via URL: ${maskedUrl}`);
        connection = new Redis(redisConfig.url, enhancedOptions);
      } else {
        // Validate host and port are present
        if (!redisConfig.host || !redisConfig.port) {
          throw new Error(
            `Cannot create ${type} connection: REDIS_HOST and REDIS_PORT must be configured when not using REDIS_URL`
          );
        }
        this.log('debug', `Creating ${type} connection: ${redisConfig.host}:${redisConfig.port}`);
        connection = new Redis(enhancedOptions);
      }

      return connection;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.log('error', `Failed to create ${type} connection`, { error: errorMsg });
      throw new Error(`Failed to create ${type} Redis connection: ${errorMsg}`);
    }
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
      // Don't process errors during shutdown
      if (this.isShuttingDown) {
        return;
      }

      // Track failure for circuit breaker
      this.recordFailure(entry);
      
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
      // Don't process reconnecting events during shutdown
      if (this.isShuttingDown) {
        return;
      }

      // Prevent circular restart loops: check if we're already in a reconnection state
      // and if we've exceeded the maximum attempts
      const currentReconnectCount = entry.state.reconnectCount;
      
      // Update state with new reconnection attempt
      entry.state = entry.state.withReconnect();
      const newReconnectCount = entry.state.reconnectCount;
      
      this.log('info', `${type}: reconnecting (attempt ${newReconnectCount}, delay: ${delay}ms)`);
      
      // Limit reconnection attempts to prevent loops
      // Use circuit breaker to stop after too many attempts
      if (newReconnectCount > CIRCUIT_BREAKER_CONFIG.MAX_CONSECUTIVE_FAILURES) {
        this.log('warn', `${type}: Max reconnection attempts reached (${newReconnectCount}). Opening circuit breaker.`);
        this.openCircuitBreaker(entry);
        // Force disconnect to stop reconnection loop
        try {
          connection.disconnect();
          entry.state = entry.state.withStatus('closed');
          this.log('warn', `${type}: Disconnected to prevent reconnection loop`);
        } catch (error) {
          this.log('error', `${type}: Error during forced disconnect`, { error });
        }
        return;
      }
      
      this.eventCallbacks.onReconnecting?.(type, newReconnectCount);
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
   * 
   * SECURITY: Health checks should never trigger reconnections to prevent loops.
   * They only monitor and log status.
   */
  private startHealthMonitoring(entry: ConnectionEntry): void {
    if (entry.healthCheckTimer) {
      return;
    }

    // Use a flag to prevent concurrent health checks
    let healthCheckInProgress = false;

    entry.healthCheckTimer = setInterval(async () => {
      // Prevent concurrent health checks (race condition protection)
      if (healthCheckInProgress) {
        return;
      }

      // Don't run health checks during shutdown
      if (this.isShuttingDown) {
        return;
      }

      // Don't run health checks if connection is in terminal state
      if (entry.state.status === 'closed' || entry.state.status === 'error') {
        return;
      }

      healthCheckInProgress = true;
      try {
        const health = await this.checkConnectionHealth(entry);
        
        // Log unhealthy status but don't trigger reconnection
        // The connection's own error handlers will manage reconnection
        if (!health.healthy && entry.state.status === 'ready') {
          this.log('warn', `Health check detected unhealthy ${entry.type} connection`, {
            error: health.error,
            latency: health.latency,
          });
          // Update state but don't trigger reconnection - let natural error handling do it
          entry.state = entry.state.withMetadata('lastHealthCheck', {
            healthy: false,
            timestamp: new Date().toISOString(),
            error: health.error,
          });
        } else if (health.healthy) {
          // Reset health check metadata on success
          entry.state = entry.state.withMetadata('lastHealthCheck', {
            healthy: true,
            timestamp: new Date().toISOString(),
            latency: health.latency,
          });
        }
      } catch (error) {
        this.log('error', `Health check failed for ${entry.type}`, { error });
      } finally {
        healthCheckInProgress = false;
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
   * Register shutdown handlers (with deduplication)
   * 
   * SECURITY: Only registers handlers if lifecycle manager hasn't already done so.
   * This prevents duplicate handlers and ensures proper coordination.
   * 
   * NOTE: The lifecycle manager is the primary shutdown coordinator.
   * This handler is a fallback for cases where lifecycle manager isn't used.
   */
  private registerShutdownHandlers(): void {
    // Check if lifecycle manager has already registered handlers
    // We detect this by checking if process listeners exist
    const hasLifecycleHandlers = process.listenerCount('SIGTERM') > 0 || 
                                  process.listenerCount('SIGINT') > 0;
    
    if (hasLifecycleHandlers) {
      this.log('debug', 'Lifecycle manager detected, skipping duplicate shutdown handler registration');
      return;
    }

    const signals: NodeJS.Signals[] = ['SIGTERM', 'SIGINT'];
    let handlerRegistered = false;

    for (const signal of signals) {
      // Use once() to prevent duplicate handlers
      process.once(signal, async () => {
        if (handlerRegistered) {
          this.log('debug', `Shutdown handler already executed for ${signal}, ignoring`);
          return;
        }
        handlerRegistered = true;
        
        this.log('info', `Received ${signal}, initiating Redis connection shutdown...`);
        try {
          // This is idempotent - safe to call even if lifecycle manager also calls it
          await this.shutdown();
        } catch (error) {
          this.log('error', 'Error during Redis shutdown', { error });
        }
        // Don't call process.exit() here - let lifecycle manager handle it
        // If lifecycle manager isn't used, Node.js will exit naturally
      });
    }

    // Note: Uncaught exception handlers are managed by lifecycle manager
    // Don't register here to avoid duplication and ensure consistent error handling
  }

  /**
   * Check if circuit breaker is open
   */
  private isCircuitBreakerOpen(entry: ConnectionEntry): boolean {
    const { circuitBreaker } = entry;
    
    if (!circuitBreaker.isOpen) {
      return false;
    }

    // Check if we can attempt half-open
    if (circuitBreaker.nextAttemptTime && Date.now() >= circuitBreaker.nextAttemptTime) {
      // Transition to half-open state
      circuitBreaker.isOpen = false;
      circuitBreaker.nextAttemptTime = null;
      return false;
    }

    return true;
  }

  /**
   * Open circuit breaker
   */
  private openCircuitBreaker(entry: ConnectionEntry): void {
    entry.circuitBreaker.isOpen = true;
    entry.circuitBreaker.nextAttemptTime = Date.now() + CIRCUIT_BREAKER_CONFIG.HALF_OPEN_TIMEOUT_MS;
    this.log('warn', `Circuit breaker OPEN for ${entry.type} connection. Will retry after ${CIRCUIT_BREAKER_CONFIG.HALF_OPEN_TIMEOUT_MS}ms`);
  }

  /**
   * Reset circuit breaker on success
   */
  private resetCircuitBreaker(entry: ConnectionEntry): void {
    entry.circuitBreaker.failures = 0;
    entry.circuitBreaker.lastFailureTime = null;
    entry.circuitBreaker.isOpen = false;
    entry.circuitBreaker.nextAttemptTime = null;
    entry.consecutiveFailures = 0;
  }

  /**
   * Record a failure for circuit breaker
   */
  private recordFailure(entry: ConnectionEntry): void {
    entry.circuitBreaker.failures++;
    entry.circuitBreaker.lastFailureTime = Date.now();
    entry.consecutiveFailures++;
    
    if (entry.consecutiveFailures >= CIRCUIT_BREAKER_CONFIG.FAILURE_THRESHOLD) {
      this.openCircuitBreaker(entry);
    }
  }

  /**
   * Calculate exponential backoff delay
   */
  private calculateBackoffDelay(entry: ConnectionEntry | undefined): number {
    if (!entry || entry.consecutiveFailures === 0) {
      return 0;
    }

    if (entry.consecutiveFailures >= CIRCUIT_BREAKER_CONFIG.MAX_CONSECUTIVE_FAILURES) {
      // Max backoff reached
      return CIRCUIT_BREAKER_CONFIG.MAX_BACKOFF_MS;
    }

    const delay = Math.min(
      CIRCUIT_BREAKER_CONFIG.INITIAL_BACKOFF_MS * 
        Math.pow(CIRCUIT_BREAKER_CONFIG.BACKOFF_MULTIPLIER, entry.consecutiveFailures - 1),
      CIRCUIT_BREAKER_CONFIG.MAX_BACKOFF_MS
    );

    return delay;
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Check connection attempt rate limit (security) using sliding window
   * Prevents connection storms and potential DoS attacks
   * 
   * Also prevents rapid reconnection loops by enforcing minimum time between reconnections
   */
  private checkConnectionAttemptRateLimit(type: ConnectionType): boolean {
    const now = Date.now();
    
    // Check minimum time between reconnections (prevents loops)
    const lastSuccess = this.lastSuccessfulConnection.get(type);
    if (lastSuccess) {
      const timeSinceLastSuccess = now - lastSuccess;
      if (timeSinceLastSuccess < this.MIN_TIME_BETWEEN_RECONNECTIONS_MS) {
        const waitTime = Math.ceil((this.MIN_TIME_BETWEEN_RECONNECTIONS_MS - timeSinceLastSuccess) / 1000);
        this.log('warn', `Too soon to reconnect ${type} connection. Wait ${waitTime}s to prevent loop.`);
        return false;
      }
    }
    
    const windowStart = now - this.CONNECTION_ATTEMPT_WINDOW_MS;
    
    // Get existing timestamps for this connection type
    let timestamps = this.connectionAttemptTimestamps.get(type) || [];
    
    // Remove timestamps outside the sliding window
    timestamps = timestamps.filter(ts => ts > windowStart);
    
    // Check if rate limit exceeded
    if (timestamps.length >= this.MAX_CONNECTION_ATTEMPTS_PER_MINUTE) {
      const oldestAttempt = timestamps[0];
      const waitTime = Math.ceil((oldestAttempt + this.CONNECTION_ATTEMPT_WINDOW_MS - now) / 1000);
      this.log('warn', `Rate limit exceeded for ${type} connection attempts. Retry after ${waitTime}s`);
      return false;
    }
    
    // Add current attempt timestamp
    timestamps.push(now);
    this.connectionAttemptTimestamps.set(type, timestamps);
    
    return true;
  }

  /**
   * Reset connection attempt counter (called on successful connection)
   */
  private resetConnectionAttemptCounter(type: ConnectionType): void {
    // Clear recent attempts on successful connection (reset rate limit window)
    this.connectionAttemptTimestamps.delete(type);
  }

  /**
   * Close a connection entry
   */
  private async closeConnectionEntry(entry: ConnectionEntry, updateState: boolean = true): Promise<void> {
    this.stopHealthMonitoring(entry);

    try {
      // Use quit() for graceful shutdown if connection is ready
      if (entry.connection.status === 'ready') {
        await Promise.race([
          entry.connection.quit(),
          this.sleep(5000), // 5s timeout for quit
        ]);
      } else {
        // Force disconnect if not ready
        entry.connection.disconnect();
      }
      
      if (updateState) {
        entry.state = entry.state.withStatus('closed');
      }
    } catch (error) {
      this.log('warn', `Error during quit for ${entry.type}, forcing disconnect`);
      entry.connection.disconnect();
      if (updateState) {
        entry.state = entry.state.withStatus('closed');
      }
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
   * Shutdown all connections (idempotent)
   */
  async shutdown(): Promise<void> {
    // Return existing shutdown promise if already in progress
    if (this.shutdownPromise) {
      return this.shutdownPromise;
    }

    if (this.isShuttingDown) {
      return;
    }

    this.shutdownPromise = this.performShutdown();
    return this.shutdownPromise;
  }

  /**
   * Perform the actual shutdown
   */
  private async performShutdown(): Promise<void> {
    this.isShuttingDown = true;
    this.log('info', 'Shutting down all connections...');

    try {
      // Cancel any pending initializations
      this.initPromises.clear();
      this.activeInitializations.clear();

      // Close all connections in parallel (with timeout)
      const closePromises = Array.from(this.connections.keys()).map((type) =>
        this.close(type).catch((error) => {
          this.log('warn', `Error closing ${type} connection`, { error: error instanceof Error ? error.message : String(error) });
        })
      );

      await Promise.race([
        Promise.allSettled(closePromises),
        this.sleep(10000), // 10s timeout for shutdown
      ]);

      this.connections.clear();
      this.initPromises.clear();
      this.activeInitializations.clear();
      this.connectionAttemptTimestamps.clear();
      this.lastSuccessfulConnection.clear();

      this.log('info', 'All connections closed');
    } finally {
      // Allow reset for testing
      // Don't reset isShuttingDown here - it stays true until reset()
      this.shutdownPromise = null;
    }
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
    this.shutdownPromise = null;
    this.connectionAttemptTimestamps.clear();
    this.lastSuccessfulConnection.clear();
    
    // Reset mutexes
    this.initMutexes.clear();
    this.initMutexes.set('general', new Mutex());
    this.initMutexes.set('bullmq', new Mutex());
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

