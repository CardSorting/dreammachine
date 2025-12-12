// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Redis connection can only be used on the server');
}

import Redis from 'ioredis';
import type { RedisConnectionState, ConnectionHealth } from './types';
import { REDIS_CONSTANTS } from './constants';
import { redisConfig, createRedisOptions, createRedisOptionsForBullMQ } from './config';
import { setupConnectionEventHandlers } from './events';

/**
 * Singleton Redis connection manager
 * Manages connection lifecycle, health monitoring, and automatic reconnection
 */
class RedisConnectionManager {
  private connection: Redis | null = null;
  private state: RedisConnectionState = {
    status: 'disconnected',
    reconnectCount: 0,
  };
  private healthCheckInterval: NodeJS.Timeout | null = null;

  /**
   * Get or create the Redis connection
   * Implements singleton pattern with proper lifecycle management
   */
  getConnection(): Redis {
    if (this.connection) {
      return this.connection;
    }

    this.validateServerSide();

    try {
      this.connection = this.createConnection();
      this.setupEventHandlers();
      this.startHealthMonitoring();
      return this.connection;
    } catch (error) {
      this.handleConnectionError(error);
      throw error;
    }
  }

  /**
   * Validate that we're running server-side
   */
  private validateServerSide(): void {
    if (typeof window !== 'undefined') {
      throw new Error(
        'Redis connection cannot be used in client-side code. This is a security risk.'
      );
    }
  }

  /**
   * Create a new Redis connection with proper configuration
   */
  private createConnection(): Redis {
    const options = createRedisOptions();

    // Use URL if provided (for cloud providers like Upstash, Redis Cloud)
    if (redisConfig.url) {
      // Log connection details for debugging (without sensitive data)
      const urlForLogging = redisConfig.url.replace(/:[^:@]+@/, ':****@'); // Mask password
      console.log(`🔌 Connecting to Redis via URL: ${urlForLogging.split('@')[1] || urlForLogging}`);
      return new Redis(redisConfig.url, options);
    }

    // Use individual connection parameters
    console.log(`🔌 Connecting to Redis: ${redisConfig.host}:${redisConfig.port} (TLS: ${redisConfig.tls ? 'enabled' : 'disabled'})`);
    return new Redis(options);
  }

  /**
   * Set up event handlers for connection monitoring
   */
  private setupEventHandlers(): void {
    if (!this.connection) return;

    setupConnectionEventHandlers(this.connection, this.state, {
      onStateChange: (state) => {
        this.state = state;
      },
    });
  }

  /**
   * Handle connection creation error
   */
  private handleConnectionError(error: unknown): void {
    this.state.status = 'error';
    this.state.lastError = error instanceof Error ? error : new Error('Unknown error');
    throw new Error(
      `Failed to create Redis connection: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }

  /**
   * Start periodic health monitoring
   */
  private startHealthMonitoring(): void {
    if (this.healthCheckInterval) {
      return;
    }

    this.healthCheckInterval = setInterval(async () => {
      try {
        await this.checkHealth();
      } catch (error) {
        console.error('Health check failed:', error);
      }
    }, REDIS_CONSTANTS.HEALTH_CHECK_INTERVAL_MS);
  }

  /**
   * Stop health monitoring
   */
  private stopHealthMonitoring(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }

  /**
   * Check connection health
   */
  async checkHealth(): Promise<ConnectionHealth> {
    if (!this.connection) {
      return {
        healthy: false,
        error: 'Connection not initialized',
      };
    }

    try {
      const startTime = Date.now();
      const result = await this.connection.ping();
      const latency = Date.now() - startTime;

      if (result === 'PONG') {
        return {
          healthy: true,
          latency,
        };
      }

      return {
        healthy: false,
        error: 'Unexpected PING response',
        latency,
      };
    } catch (error) {
      return {
        healthy: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Check if connection is ready
   */
  isConnected(): boolean {
    if (!this.connection) {
      return false;
    }

    // ioredis status can be: 'wait', 'end', 'connect', 'connecting', 'ready', 'close', 'reconnecting'
    // Only 'ready' means fully connected and ready to accept commands
    return this.connection.status === 'ready';
  }

  /**
   * Wait for connection to be ready
   * Useful for initialization code that needs to ensure Redis is connected
   * 
   * @param timeoutMs - Maximum time to wait in milliseconds
   * @returns Promise that resolves when connection is ready, or rejects on timeout
   */
  async waitForReady(timeoutMs: number = REDIS_CONSTANTS.DEFAULT_WAIT_FOR_READY_TIMEOUT_MS): Promise<void> {
    if (!this.connection) {
      throw new Error('Connection not initialized');
    }

    // Store connection in local variable for TypeScript narrowing
    const connection = this.connection;

    // If already ready, return immediately
    if (this.isConnected()) {
      return;
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error(`Redis connection timeout after ${timeoutMs}ms`));
      }, timeoutMs);

      const onReady = () => {
        cleanup();
        resolve();
      };

      const onError = (err: Error) => {
        cleanup();
        reject(err);
      };

      const cleanup = () => {
        clearTimeout(timeout);
        connection?.removeListener('ready', onReady);
        connection?.removeListener('error', onError);
      };

      // Check again in case it became ready between checks
      if (this.isConnected()) {
        cleanup();
        resolve();
        return;
      }

      connection.once('ready', onReady);
      connection.once('error', onError);
    });
  }

  /**
   * Get connection state
   */
  getState(): Readonly<RedisConnectionState> {
    return { ...this.state };
  }

  /**
   * Close connection gracefully
   */
  async close(): Promise<void> {
    this.stopHealthMonitoring();

    if (!this.connection) {
      return;
    }

    try {
      await this.connection.quit();
      this.connection = null;
      this.state.status = 'disconnected';
      console.log('✅ Redis connection closed gracefully');
    } catch (error) {
      console.error('❌ Error closing Redis connection:', error);
      // Force disconnect if quit fails
      if (this.connection) {
        this.connection.disconnect();
      }
      this.connection = null;
      this.state.status = 'disconnected';
    }
  }

  /**
   * Reset connection (useful for testing)
   * @internal
   */
  reset(): void {
    this.stopHealthMonitoring();
    if (this.connection) {
      this.connection.disconnect();
      this.connection = null;
    }
    this.state = {
      status: 'disconnected',
      reconnectCount: 0,
    };
  }
}

// Singleton instance
const connectionManager = new RedisConnectionManager();

/**
 * Get the Redis connection instance
 * Creates connection if it doesn't exist
 */
export function getRedisConnection(): Redis {
  return connectionManager.getConnection();
}

/**
 * Check if Redis connection is ready
 */
export function isRedisConnected(): Promise<boolean> {
  return Promise.resolve(connectionManager.isConnected());
}

/**
 * Perform health check on Redis connection
 */
export async function healthCheck(): Promise<{ healthy: boolean; error?: string }> {
  const health = await connectionManager.checkHealth();
  return {
    healthy: health.healthy,
    error: health.error,
  };
}

/**
 * Close Redis connection gracefully
 */
export async function closeRedisConnection(): Promise<void> {
  await connectionManager.close();
}

/**
 * Get connection state
 */
export function getConnectionState(): Readonly<RedisConnectionState> {
  return connectionManager.getState();
}

/**
 * Wait for Redis connection to be ready
 * Useful for initialization code that needs to ensure Redis is connected
 * 
 * @param timeoutMs - Maximum time to wait in milliseconds
 * @returns Promise that resolves when connection is ready, or rejects on timeout
 */
export async function waitForRedisReady(timeoutMs?: number): Promise<void> {
  // Ensure connection exists
  connectionManager.getConnection();
  return connectionManager.waitForReady(timeoutMs);
}

/**
 * Reset connection (useful for testing)
 * @internal
 */
export function resetRedisConnection(): void {
  connectionManager.reset();
}

/**
 * Get a Redis connection configured for BullMQ
 * BullMQ requires maxRetriesPerRequest to be null
 * This creates a separate connection instance for BullMQ use
 */
export function getRedisConnectionForBullMQ(): Redis {
  const options = createRedisOptionsForBullMQ();
  
  // Use URL if provided (for cloud providers like Upstash, Redis Cloud)
  if (redisConfig.url) {
    // Log connection details for debugging (without sensitive data)
    const urlForLogging = redisConfig.url.replace(/:[^:@]+@/, ':****@'); // Mask password
    console.log(`🔌 [BullMQ] Connecting to Redis via URL: ${urlForLogging.split('@')[1] || urlForLogging}`);
    return new Redis(redisConfig.url, options);
  }

  // Use individual connection parameters
  console.log(`🔌 [BullMQ] Connecting to Redis: ${redisConfig.host}:${redisConfig.port} (TLS: ${redisConfig.tls ? 'enabled' : 'disabled'})`);
  return new Redis(options);
}
