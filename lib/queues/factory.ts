/**
 * Queue Factory
 * 
 * Creates and manages BullMQ queues with proper connection management.
 * Uses the unified Redis connection manager to prevent race conditions
 * and ensure proper resource cleanup.
 * 
 * @module lib/queues/factory
 */

// Server-only code validation
if (typeof window !== 'undefined') {
  throw new Error('Queue factory can only be used on the server');
}

import { Queue } from 'bullmq';
import type { JobsOptions } from 'bullmq';
import type Redis from 'ioredis';
import { getConnectionAsync, getConnectionSync, isConnectionReady } from '../redis/core/UnifiedConnectionManager';
import { getQueueConfig, type QueueConfig } from './config';
import { getQueueRegistry } from './core/QueueRegistry';
import { getQueueEventManager } from './events/QueueEventManager';
import { getLogger } from './observability';
import { QueueCreationError } from './errors';

/**
 * Queue registry entry
 */
interface QueueRegistryEntry<TData = any, TResult = any> {
  queue: Queue<TData, TResult>;
  name: string;
  config: QueueConfig;
}

/**
 * Queue factory for creating and managing BullMQ queues
 * Implements singleton pattern with registry for managing multiple queues
 */
class QueueFactory {
  private queues: Map<string, QueueRegistryEntry> = new Map();
  private readonly eventManager = getQueueEventManager();
  private readonly logger = getLogger();

  /**
   * Get Redis connection for BullMQ (async)
   * Uses unified connection manager - no need for local caching
   */
  private async getRedisConnectionAsync(): Promise<Redis> {
    // Unified manager handles deduplication and caching
    return getConnectionAsync('bullmq');
  }

  /**
   * Get Redis connection for BullMQ (sync)
   * The unified manager handles initialization state internally
   */
  private getRedisConnection(): Redis {
    // Try to get sync connection - unified manager handles readiness
    try {
      return getConnectionSync('bullmq');
    } catch {
      // Start async initialization for future calls
      this.getRedisConnectionAsync().catch((err) => {
        this.logger.error('Failed to initialize BullMQ connection', err as Error);
      });
      // Re-throw - caller should use async method or wait
      throw new Error(
        'BullMQ connection not ready. Use createQueueAsync() for async initialization.'
      );
    }
  }

  /**
   * Create or get a queue instance (async - recommended)
   * 
   * @param queueName - Name of the queue
   * @param options - Optional job options to override defaults
   * @returns Promise resolving to Queue instance
   */
  async createQueueAsync<TData = any, TResult = any>(
    queueName: string,
    options?: Partial<JobsOptions>
  ): Promise<Queue<TData, TResult>> {
    // Return existing queue if available
    const existing = this.queues.get(queueName);
    if (existing) {
      return existing.queue as Queue<TData, TResult>;
    }

    // Get configuration and connection
    const config = getQueueConfig(queueName);
    const redisConnection = await this.getRedisConnectionAsync();

    return this.createQueueWithConnection(queueName, config, redisConnection, options);
  }

  /**
   * Create or get a queue instance (sync)
   * 
   * @param queueName - Name of the queue
   * @param options - Optional job options to override defaults
   * @returns Queue instance
   */
  createQueue<TData = any, TResult = any>(
    queueName: string,
    options?: Partial<JobsOptions>
  ): Queue<TData, TResult> {
    // Return existing queue if available
    const existing = this.queues.get(queueName);
    if (existing) {
      return existing.queue as Queue<TData, TResult>;
    }

    // Get configuration for this queue
    const config = getQueueConfig(queueName);
    const redisConnection = this.getRedisConnection();

    return this.createQueueWithConnection(queueName, config, redisConnection, options);
  }

  /**
   * Create queue with provided connection
   */
  private createQueueWithConnection<TData = any, TResult = any>(
    queueName: string,
    config: QueueConfig,
    redisConnection: Redis,
    options?: Partial<JobsOptions>
  ): Queue<TData, TResult> {
    // Merge default options with overrides
    const jobOptions: JobsOptions = {
      ...config.defaultJobOptions,
      ...options,
    };

    // Create queue instance
    const queue = new Queue<TData, TResult>(queueName, {
      connection: redisConnection,
      defaultJobOptions: jobOptions,
      ...config.queueOptions,
    });

    // Set up event listeners using event manager
    this.eventManager.setupQueueEvents(queue, queueName);

    // Register queue
    this.queues.set(queueName, {
      queue,
      name: queueName,
      config,
    });

    // Register in global registry
    const registry = getQueueRegistry();
    registry.register(
      queueName,
      config,
      () => queue,
      {
        type: this.inferQueueType(queueName),
        description: `Queue for ${queueName}`,
      }
    );

    this.logger.info(`Queue created: ${queueName}`, { queueName });

    return queue;
  }

  /**
   * Infer queue type from name
   */
  private inferQueueType(queueName: string): string {
    if (queueName.includes('story')) return 'story';
    if (queueName.includes('image')) return 'image';
    if (queueName.includes('word') || queueName.includes('timing')) return 'processing';
    return 'other';
  }

  /**
   * Get an existing queue instance
   */
  getQueue<TData = any, TResult = any>(queueName: string): Queue<TData, TResult> | null {
    const entry = this.queues.get(queueName);
    return (entry?.queue as Queue<TData, TResult>) ?? null;
  }

  /**
   * Get or create a queue instance
   */
  getOrCreateQueue<TData = any, TResult = any>(
    queueName: string,
    options?: Partial<JobsOptions>
  ): Queue<TData, TResult> {
    const existing = this.getQueue<TData, TResult>(queueName);
    if (existing) {
      return existing;
    }
    return this.createQueue<TData, TResult>(queueName, options);
  }

  /**
   * Get or create a queue instance (async)
   */
  async getOrCreateQueueAsync<TData = any, TResult = any>(
    queueName: string,
    options?: Partial<JobsOptions>
  ): Promise<Queue<TData, TResult>> {
    const existing = this.getQueue<TData, TResult>(queueName);
    if (existing) {
      return existing;
    }
    return this.createQueueAsync<TData, TResult>(queueName, options);
  }

  /**
   * Create queue with error handling
   */
  private async createQueueWithErrorHandling<TData = any, TResult = any>(
    queueName: string,
    options?: Partial<JobsOptions>
  ): Promise<Queue<TData, TResult>> {
    try {
      return await this.createQueueAsync<TData, TResult>(queueName, options);
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(`Failed to create queue: ${queueName}`, err, { queueName });
      throw new QueueCreationError(queueName, err);
    }
  }

  /**
   * Close a specific queue
   */
  async closeQueue(queueName: string): Promise<void> {
    const entry = this.queues.get(queueName);
    if (!entry) return;

    try {
      await entry.queue.close();
      this.queues.delete(queueName);
      
      // Unregister from global registry
      try {
        const registry = getQueueRegistry();
        registry.unregister(queueName);
      } catch {
        // Ignore registry errors
      }
      
      this.logger.info(`Queue closed: ${queueName}`, { queueName });
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(`Error closing queue: ${queueName}`, err, { queueName });
      this.queues.delete(queueName);
    }
  }

  /**
   * Close all queues
   */
  async closeAll(): Promise<void> {
    const closePromises = Array.from(this.queues.keys()).map((name) =>
      this.closeQueue(name)
    );
    await Promise.allSettled(closePromises);
    this.logger.info('All queues closed');
  }

  /**
   * Get all registered queue names
   */
  getQueueNames(): string[] {
    return Array.from(this.queues.keys());
  }

  /**
   * Get queue registry entry
   */
  getRegistryEntry(queueName: string): QueueRegistryEntry | undefined {
    return this.queues.get(queueName);
  }

  /**
   * Get all registry entries
   */
  getAllRegistryEntries(): QueueRegistryEntry[] {
    return Array.from(this.queues.values());
  }

  /**
   * Reset factory (useful for testing)
   * @internal
   */
  async reset(): Promise<void> {
    await this.closeAll();
    this.queues.clear();
    // Connection state is managed by unified connection manager
  }
}

// Singleton instance
const queueFactory = new QueueFactory();

// ============================================================================
// Public API
// ============================================================================

/**
 * Create or get a queue instance
 */
export function createQueue<TData = any, TResult = any>(
  queueName: string,
  options?: Partial<JobsOptions>
): Queue<TData, TResult> {
  return queueFactory.createQueue<TData, TResult>(queueName, options);
}

/**
 * Create or get a queue instance (async)
 */
export async function createQueueAsync<TData = any, TResult = any>(
  queueName: string,
  options?: Partial<JobsOptions>
): Promise<Queue<TData, TResult>> {
  return queueFactory.createQueueAsync<TData, TResult>(queueName, options);
}

/**
 * Get an existing queue instance
 */
export function getQueue<TData = any, TResult = any>(
  queueName: string
): Queue<TData, TResult> | null {
  return queueFactory.getQueue<TData, TResult>(queueName);
}

/**
 * Get or create a queue instance
 */
export function getOrCreateQueue<TData = any, TResult = any>(
  queueName: string,
  options?: Partial<JobsOptions>
): Queue<TData, TResult> {
  return queueFactory.getOrCreateQueue<TData, TResult>(queueName, options);
}

/**
 * Get or create a queue instance (async)
 */
export async function getOrCreateQueueAsync<TData = any, TResult = any>(
  queueName: string,
  options?: Partial<JobsOptions>
): Promise<Queue<TData, TResult>> {
  return queueFactory.getOrCreateQueueAsync<TData, TResult>(queueName, options);
}

/**
 * Close a specific queue
 */
export async function closeQueue(queueName: string): Promise<void> {
  await queueFactory.closeQueue(queueName);
}

/**
 * Close all queues
 */
export async function closeAllQueues(): Promise<void> {
  await queueFactory.closeAll();
}

/**
 * Get all registered queue names
 */
export function getQueueNames(): string[] {
  return queueFactory.getQueueNames();
}

/**
 * Get queue registry entry
 * @internal
 */
export function getQueueRegistryEntry(queueName: string): QueueRegistryEntry | undefined {
  return queueFactory.getRegistryEntry(queueName);
}
