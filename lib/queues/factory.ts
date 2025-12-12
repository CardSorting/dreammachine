// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Queue factory can only be used on the server');
}

import { Queue } from 'bullmq';
import type { JobsOptions } from 'bullmq';
import { getRedisConnectionForBullMQ } from '../redis/server';
import { getQueueConfig, type QueueConfig } from './config';
import { getQueueRegistry } from './core/QueueRegistry';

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

  /**
   * Create or get a queue instance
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
    const redisConnection = getRedisConnectionForBullMQ();

    // Merge default options with overrides (native BullMQ JobsOptions)
    const jobOptions: JobsOptions = {
      ...config.defaultJobOptions,
      ...options,
    };

    // Create queue instance using native BullMQ QueueOptions
    const queue = new Queue<TData, TResult>(queueName, {
      connection: redisConnection,
      defaultJobOptions: jobOptions,
      // Merge any queue-level options from config
      ...config.queueOptions,
    });

    // Set up event listeners
    this.setupQueueEvents(queue, queueName);

    // Register queue in local registry
    this.queues.set(queueName, {
      queue,
      name: queueName,
      config,
    });

    // Register queue in global QueueRegistry
    const registry = getQueueRegistry();
    registry.register(
      queueName,
      config,
      () => queue,
      {
        type: queueName.includes('story') ? 'story' : queueName.includes('image') ? 'image' : 'other',
        description: `Queue for ${queueName}`,
      }
    );

    console.log(`✅ Queue created: ${queueName}`);

    return queue;
  }

  /**
   * Get an existing queue instance
   * 
   * @param queueName - Name of the queue
   * @returns Queue instance or null if not found
   */
  getQueue<TData = any, TResult = any>(queueName: string): Queue<TData, TResult> | null {
    const entry = this.queues.get(queueName);
    return (entry?.queue as Queue<TData, TResult>) ?? null;
  }

  /**
   * Get or create a queue instance
   * 
   * @param queueName - Name of the queue
   * @param options - Optional job options to override defaults
   * @returns Queue instance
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
   * Set up event listeners for queue monitoring
   */
  private setupQueueEvents(queue: Queue, queueName: string): void {
    queue.on('error', (error) => {
      console.error(`❌ Queue error [${queueName}]:`, error);
    });

    // Note: Some events like 'active' and 'stalled' are on Worker, not Queue
    // These are handled in workerFactory.ts
    queue.on('waiting', (job) => {
      console.log(`⏳ Job waiting [${queueName}]:`, typeof job === 'string' ? job : job.id);
    });

    queue.on('progress', (job, progress) => {
      const jobId = typeof job === 'string' ? job : (job as any).id;
      console.log(`📊 Job progress [${queueName}]:`, jobId, progress);
    });

    // Note: 'completed' and 'failed' events are emitted by Worker, not Queue
    // These are handled in workerFactory.ts

    queue.on('paused', () => {
      console.log(`⏸️ Queue paused [${queueName}]`);
    });

    queue.on('resumed', () => {
      console.log(`▶️ Queue resumed [${queueName}]`);
    });

    queue.on('cleaned', (jobs, type) => {
      console.log(`🧹 Queue cleaned [${queueName}]: ${jobs.length} ${type} jobs`);
    });
  }

  /**
   * Close a specific queue
   */
  async closeQueue(queueName: string): Promise<void> {
    const entry = this.queues.get(queueName);
    if (entry) {
      try {
        await entry.queue.close();
        this.queues.delete(queueName);
        
        // Unregister from global registry
        const registry = getQueueRegistry();
        registry.unregister(queueName);
        
        console.log(`✅ Queue closed: ${queueName}`);
      } catch (error) {
        console.error(`❌ Error closing queue [${queueName}]:`, error);
        this.queues.delete(queueName);
        
        // Still try to unregister
        try {
          const registry = getQueueRegistry();
          registry.unregister(queueName);
        } catch {
          // Ignore registry errors
        }
      }
    }
  }

  /**
   * Close all queues
   */
  async closeAll(): Promise<void> {
    const closePromises = Array.from(this.queues.keys()).map((name) =>
      this.closeQueue(name)
    );
    await Promise.all(closePromises);
    console.log('✅ All queues closed');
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
  }
}

// Singleton instance
const queueFactory = new QueueFactory();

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

