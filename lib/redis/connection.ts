import Redis, { RedisOptions } from 'ioredis';
import { redisConfig } from './config';

/**
 * Redis connection state
 */
export interface RedisConnectionState {
  status: 'disconnected' | 'connecting' | 'connected' | 'ready' | 'error';
  lastError?: Error;
  connectedAt?: Date;
  reconnectCount: number;
}

/**
 * Connection health check result
 */
export interface ConnectionHealth {
  healthy: boolean;
  error?: string;
  latency?: number;
}

/**
 * Singleton Redis connection instance
 * Manages connection lifecycle, health monitoring, and automatic reconnection
 */
class RedisConnectionManager {
  private connection: Redis | null = null;
  private state: RedisConnectionState = {
    status: 'disconnected',
    reconnectCount: 0,
  };
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private readonly healthCheckIntervalMs = 30000; // 30 seconds

  /**
   * Get or create the Redis connection
   * Implements singleton pattern with proper lifecycle management
   */
  getConnection(): Redis {
    if (this.connection) {
      return this.connection;
    }

    // Validate server-side environment
    if (typeof window !== 'undefined') {
      throw new Error(
        'Redis connection cannot be used in client-side code. This is a security risk.'
      );
    }

    try {
      this.connection = this.createConnection();
      this.setupEventHandlers();
      this.startHealthMonitoring();
      return this.connection;
    } catch (error) {
      this.state.status = 'error';
      this.state.lastError = error instanceof Error ? error : new Error('Unknown error');
      throw new Error(
        `Failed to create Redis connection: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Create a new Redis connection with proper configuration
   */
  private createConnection(): Redis {
    const options: RedisOptions = {
      host: redisConfig.host,
      port: redisConfig.port,
      password: redisConfig.password,
      ...redisConfig.connection,
    };

    // Add TLS configuration if enabled
    if (redisConfig.tls) {
      options.tls = {
        rejectUnauthorized: false, // Allow self-signed certificates (common in cloud Redis)
      };
    }

    // Use URL if provided (for cloud providers)
    if (redisConfig.url) {
      return new Redis(redisConfig.url, {
        ...redisConfig.connection,
        ...(redisConfig.tls && {
          tls: {
            rejectUnauthorized: false,
          },
        }),
      });
    }

    return new Redis(options);
  }

  /**
   * Set up event handlers for connection monitoring
   */
  private setupEventHandlers(): void {
    if (!this.connection) return;

    this.connection.on('connect', () => {
      this.state.status = 'connecting';
      console.log('✅ Redis connection: connecting...');
    });

    this.connection.on('ready', () => {
      this.state.status = 'ready';
      this.state.connectedAt = new Date();
      this.state.lastError = undefined;
      console.log('✅ Redis connection: ready');
    });

    this.connection.on('error', (err: Error) => {
      this.state.status = 'error';
      this.state.lastError = err;
      console.error('❌ Redis connection error:', err);
    });

    this.connection.on('close', () => {
      this.state.status = 'disconnected';
      console.log('⚠️ Redis connection: closed');
    });

    this.connection.on('reconnecting', (delay: number) => {
      this.state.status = 'connecting';
      this.state.reconnectCount++;
      console.log(`🔄 Redis connection: reconnecting (attempt ${this.state.reconnectCount}, delay: ${delay}ms)...`);
    });

    this.connection.on('end', () => {
      this.state.status = 'disconnected';
      console.log('⚠️ Redis connection: ended');
    });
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
    }, this.healthCheckIntervalMs);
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

    const status = this.connection.status;
    return status === 'ready' || status === 'connect';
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

    if (this.connection) {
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
 * Reset connection (useful for testing)
 * @internal
 */
export function resetRedisConnection(): void {
  connectionManager.reset();
}

