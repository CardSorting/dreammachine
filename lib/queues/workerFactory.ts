/**
 * Worker Factory
 * 
 * Creates and manages BullMQ workers with proper connection management.
 * Uses the unified Redis connection manager to prevent race conditions
 * and ensure proper resource cleanup.
 * 
 * @module lib/queues/workerFactory
 */

import { Worker } from 'bullmq';
import type { Processor, WorkerOptions } from 'bullmq';
import type Redis from 'ioredis';
import { getConnectionAsync, getConnectionSync, isConnectionReady } from '../redis/core/UnifiedConnectionManager';
import { getWorkerConfig, workerConfigToOptions, type WorkerConfig } from './config';
import { WorkerLifecycleService } from '../workers/services/WorkerLifecycleService';
import { WorkerRegistry } from '../workers/services/WorkerRegistry';
import { ObservabilityService } from '../workers/services/ObservabilityService';

/**
 * Worker registry entry
 */
interface WorkerRegistryEntry<TData = any, TResult = any> {
  worker: Worker<TData, TResult>;
  name: string;
  config: WorkerConfig;
}

/**
 * Worker factory for creating and managing BullMQ workers
 * Implements singleton pattern with registry for managing multiple workers
 */
class WorkerFactory {
  private workers: Map<string, WorkerRegistryEntry> = new Map();
  private connectionReady = false;
  private initPromise: Promise<Redis> | null = null;

  /**
   * Get Redis connection for BullMQ (async)
   */
  private async getRedisConnectionAsync(): Promise<Redis> {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = getConnectionAsync('bullmq');
    const connection = await this.initPromise;
    this.connectionReady = true;
    return connection;
  }

  /**
   * Get Redis connection for BullMQ (sync)
   */
  private getRedisConnection(): Redis {
    if (this.connectionReady && isConnectionReady('bullmq')) {
      return getConnectionSync('bullmq');
    }

    // Start async initialization
    this.getRedisConnectionAsync().catch((err) => {
      console.error('Failed to initialize BullMQ connection:', err);
    });

    return getConnectionSync('bullmq');
  }

  /**
   * Create or get a worker instance (async - recommended)
   */
  async createWorkerAsync<TData = any, TResult = any>(
    queueName: string,
    processor: Processor<TData, TResult>,
    options?: Partial<WorkerOptions>
  ): Promise<Worker<TData, TResult>> {
    // Return existing worker if available
    const existing = this.workers.get(queueName);
    if (existing) {
      return existing.worker as Worker<TData, TResult>;
    }

    const config = getWorkerConfig(queueName);
    const redisConnection = await this.getRedisConnectionAsync();

    return await this.createWorkerWithConnection(queueName, processor, config, redisConnection, options);
  }

  /**
   * Create or get a worker instance (sync)
   * @deprecated Use createWorkerAsync instead - sync version may not work correctly
   */
  createWorker<TData = any, TResult = any>(
    queueName: string,
    processor: Processor<TData, TResult>,
    options?: Partial<WorkerOptions>
  ): Worker<TData, TResult> {
    // Return existing worker if available
    const existing = this.workers.get(queueName);
    if (existing) {
      return existing.worker as Worker<TData, TResult>;
    }

    // For sync version, create worker directly (not recommended)
    const config = getWorkerConfig(queueName);
    const baseOptions = workerConfigToOptions(config);
    const workerOptions: WorkerOptions = {
      ...baseOptions,
      ...options,
      connection: this.getRedisConnection(),
    };

    const worker = new Worker(queueName, processor, workerOptions);

    // Register worker in factory registry
    this.workers.set(queueName, {
      worker: worker as Worker<TData, TResult>,
      name: queueName,
      config,
    });

    return worker as Worker<TData, TResult>;
  }

  /**
   * Create worker with provided connection
   * 
   * Uses WorkerLifecycleService for consistent worker creation.
   */
  private async createWorkerWithConnection<TData = any, TResult = any>(
    queueName: string,
    processor: Processor<TData, TResult>,
    config: WorkerConfig,
    redisConnection: Redis,
    options?: Partial<WorkerOptions>
  ): Promise<Worker<TData, TResult>> {
    // Create services for worker lifecycle management
    const registry = new WorkerRegistry();
    const observability = new ObservabilityService();
    const lifecycle = new WorkerLifecycleService(registry, observability, redisConnection);

    // Create worker instance using lifecycle service
    const instance = await lifecycle.createWorker({
      queueName,
      processor,
      options,
    });

    // Register worker in factory registry
    this.workers.set(queueName, {
      worker: instance.worker as Worker<TData, TResult>,
      name: queueName,
      config,
    });

    return instance.worker as Worker<TData, TResult>;
  }

  /**
   * Get an existing worker instance
   */
  getWorker<TData = any, TResult = any>(queueName: string): Worker<TData, TResult> | null {
    const entry = this.workers.get(queueName);
    return (entry?.worker as Worker<TData, TResult>) ?? null;
  }

  /**
   * Get or create a worker instance
   */
  getOrCreateWorker<TData = any, TResult = any>(
    queueName: string,
    processor: Processor<TData, TResult>,
    options?: Partial<WorkerOptions>
  ): Worker<TData, TResult> {
    const existing = this.getWorker<TData, TResult>(queueName);
    if (existing) {
      return existing;
    }
    return this.createWorker<TData, TResult>(queueName, processor, options);
  }

  /**
   * Get or create a worker instance (async)
   */
  async getOrCreateWorkerAsync<TData = any, TResult = any>(
    queueName: string,
    processor: Processor<TData, TResult>,
    options?: Partial<WorkerOptions>
  ): Promise<Worker<TData, TResult>> {
    const existing = this.getWorker<TData, TResult>(queueName);
    if (existing) {
      return existing;
    }
    return this.createWorkerAsync<TData, TResult>(queueName, processor, options);
  }

  /**
   * Set up event listeners for worker monitoring
   * 
   * NOTE: Event handlers are now set up in bootstrap.createWorker()
   * This method is kept for backward compatibility but is no longer used.
   * @deprecated Event handlers are managed by bootstrap.createWorker()
   */
  private setupWorkerEvents(worker: Worker, queueName: string): void {
    // Event handlers are now consolidated in bootstrap.createWorker()
    // This method is kept for backward compatibility but does nothing
    // to avoid duplicate event handlers
  }

  /**
   * Close a specific worker
   */
  async closeWorker(queueName: string): Promise<void> {
    const entry = this.workers.get(queueName);
    if (!entry) return;

    try {
      await entry.worker.close();
      this.workers.delete(queueName);
      console.log(`✅ Worker closed: ${queueName}`);
    } catch (error) {
      console.error(`❌ Error closing worker [${queueName}]:`, error);
      this.workers.delete(queueName);
    }
  }

  /**
   * Close all workers
   */
  async closeAll(): Promise<void> {
    const closePromises = Array.from(this.workers.keys()).map((name) =>
      this.closeWorker(name)
    );
    await Promise.allSettled(closePromises);
    console.log('✅ All workers closed');
  }

  /**
   * Get all registered worker names
   */
  getWorkerNames(): string[] {
    return Array.from(this.workers.keys());
  }

  /**
   * Get worker registry entry
   */
  getRegistryEntry(queueName: string): WorkerRegistryEntry | undefined {
    return this.workers.get(queueName);
  }

  /**
   * Get all registry entries
   */
  getAllRegistryEntries(): WorkerRegistryEntry[] {
    return Array.from(this.workers.values());
  }

  /**
   * Reset factory (useful for testing)
   * @internal
   */
  async reset(): Promise<void> {
    await this.closeAll();
    this.workers.clear();
    this.connectionReady = false;
    this.initPromise = null;
  }
}

// Singleton instance
const workerFactory = new WorkerFactory();

// ============================================================================
// Public API
// ============================================================================

/**
 * Create or get a worker instance
 */
export function createWorker<TData = any, TResult = any>(
  queueName: string,
  processor: Processor<TData, TResult>,
  options?: Partial<WorkerOptions>
): Worker<TData, TResult> {
  return workerFactory.createWorker<TData, TResult>(queueName, processor, options);
}

/**
 * Create or get a worker instance (async)
 */
export async function createWorkerAsync<TData = any, TResult = any>(
  queueName: string,
  processor: Processor<TData, TResult>,
  options?: Partial<WorkerOptions>
): Promise<Worker<TData, TResult>> {
  return workerFactory.createWorkerAsync<TData, TResult>(queueName, processor, options);
}

/**
 * Get an existing worker instance
 */
export function getWorker<TData = any, TResult = any>(
  queueName: string
): Worker<TData, TResult> | null {
  return workerFactory.getWorker<TData, TResult>(queueName);
}

/**
 * Get or create a worker instance
 */
export function getOrCreateWorker<TData = any, TResult = any>(
  queueName: string,
  processor: Processor<TData, TResult>,
  options?: Partial<WorkerOptions>
): Worker<TData, TResult> {
  return workerFactory.getOrCreateWorker<TData, TResult>(queueName, processor, options);
}

/**
 * Get or create a worker instance (async)
 */
export async function getOrCreateWorkerAsync<TData = any, TResult = any>(
  queueName: string,
  processor: Processor<TData, TResult>,
  options?: Partial<WorkerOptions>
): Promise<Worker<TData, TResult>> {
  return workerFactory.getOrCreateWorkerAsync<TData, TResult>(queueName, processor, options);
}

/**
 * Close a specific worker
 */
export async function closeWorker(queueName: string): Promise<void> {
  await workerFactory.closeWorker(queueName);
}

/**
 * Close all workers
 */
export async function closeAllWorkers(): Promise<void> {
  await workerFactory.closeAll();
}

/**
 * Get all registered worker names
 */
export function getWorkerNames(): string[] {
  return workerFactory.getWorkerNames();
}

/**
 * Get worker registry entry
 * @internal
 */
export function getWorkerRegistryEntry(queueName: string): WorkerRegistryEntry | undefined {
  return workerFactory.getRegistryEntry(queueName);
}
