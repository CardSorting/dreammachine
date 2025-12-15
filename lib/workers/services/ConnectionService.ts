/**
 * Connection Service
 * 
 * Manages Redis connections for workers
 * 
 * @module lib/workers/services/ConnectionService
 */

import type { IConnectionManager } from '../core/interfaces';
import type { ConnectionConfig } from '../core/types';
import type Redis from 'ioredis';
import {
  validateConnectionConfig,
  validateRedisUrl,
  ConnectionError,
  formatErrorForLogging,
} from '../utils';
import { createLogger } from '../logger';
import {
  getConnectionAsync,
  isConnectionReady,
  setConnectionEventCallbacks,
} from '../../redis/core/UnifiedConnectionManager';

const logger = createLogger('connection');

/**
 * Connection Service Implementation
 */
export class ConnectionService implements IConnectionManager {
  private connection: Redis | null = null;
  private connectionType: 'bullmq' | 'general' = 'bullmq';

  /**
   * Get or create Redis connection
   */
  async getConnection(config: ConnectionConfig): Promise<Redis> {
    // Validate configuration
    validateConnectionConfig(config);
    if (!validateRedisUrl(config.redisUrl)) {
      throw new ConnectionError('Invalid Redis URL format', { url: config.redisUrl });
    }

    // Use existing connection if available and ready
    if (this.connection && this.isReady()) {
      logger.debug('Reusing existing connection');
      return this.connection;
    }

    // Set connection type
    this.connectionType = config.connectionType ?? 'bullmq';

    logger.info('Creating Redis connection', {
      type: this.connectionType,
      url: config.redisUrl.replace(/:[^:@]+@/, ':****@'),
    });

    try {
      // Set up connection event callbacks
      setConnectionEventCallbacks({
        onReady: (type) => {
          logger.info('Connection ready', { type });
        },
        onError: (type, error) => {
          logger.error('Connection error', {
            type,
            error: error.message,
          });
        },
        onReconnecting: (type, attempt) => {
          logger.warn('Connection reconnecting', { type, attempt });
        },
      });

      // Get connection from unified manager
      this.connection = await getConnectionAsync(this.connectionType);

      logger.info('Redis connection established', {
        type: this.connectionType,
        status: this.connection.status,
      });

      return this.connection;
    } catch (error) {
      const formattedError = formatErrorForLogging(error);
      logger.error('Failed to create Redis connection', {
        type: this.connectionType,
        error: formattedError,
      });

      throw new ConnectionError('Failed to create Redis connection', {
        type: this.connectionType,
        error: formattedError,
      });
    }
  }

  /**
   * Check if connection is ready
   */
  isReady(): boolean {
    if (!this.connection) {
      return false;
    }

    return isConnectionReady(this.connectionType);
  }

  /**
   * Get connection health
   */
  async getHealth(): Promise<{ connected: boolean; latencyMs?: number; error?: string }> {
    if (!this.connection) {
      return {
        connected: false,
        error: 'No connection established',
      };
    }

    try {
      const startTime = Date.now();
      await this.connection.ping();
      const latencyMs = Date.now() - startTime;

      return {
        connected: true,
        latencyMs,
      };
    } catch (error) {
      return {
        connected: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Close connection
   */
  async close(): Promise<void> {
    if (this.connection) {
      logger.info('Closing Redis connection', { type: this.connectionType });
      // Note: Connection is managed by unified manager, so we just clear reference
      this.connection = null;
    }
  }
}
