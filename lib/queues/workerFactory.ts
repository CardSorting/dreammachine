import { Worker } from 'bullmq';
import type { Processor, WorkerOptions } from 'bullmq';
import { getRedisConnectionForBullMQ } from '../redis/server';
import { getWorkerConfig, workerConfigToOptions, type WorkerConfig } from './config';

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

  /**
   * Create or get a worker instance
   * 
   * @param queueName - Name of the queue to process
   * @param processor - Job processor function
   * @param options - Optional worker options to override defaults
   * @returns Worker instance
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

    // Get configuration for this worker
    const config = getWorkerConfig(queueName);
    const redisConnection = getRedisConnectionForBullMQ();

    // Convert config to BullMQ options
    const workerOptions: WorkerOptions = {
      ...workerConfigToOptions(config, queueName),
      ...options,
      connection: redisConnection,
    };

    // Create worker instance
    const worker = new Worker<TData, TResult>(queueName, processor, workerOptions);

    // Set up event listeners
    this.setupWorkerEvents(worker, queueName);

    // Register worker
    this.workers.set(queueName, {
      worker,
      name: queueName,
      config,
    });

    console.log(`✅ Worker created: ${queueName} (concurrency: ${config.concurrency})`);

    return worker;
  }

  /**
   * Get an existing worker instance
   * 
   * @param queueName - Name of the queue
   * @returns Worker instance or null if not found
   */
  getWorker<TData = any, TResult = any>(queueName: string): Worker<TData, TResult> | null {
    const entry = this.workers.get(queueName);
    return (entry?.worker as Worker<TData, TResult>) ?? null;
  }

  /**
   * Get or create a worker instance
   * 
   * @param queueName - Name of the queue to process
   * @param processor - Job processor function
   * @param options - Optional worker options to override defaults
   * @returns Worker instance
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
   * Set up event listeners for worker monitoring
   */
  private setupWorkerEvents(worker: Worker, queueName: string): void {
    worker.on('completed', (job) => {
      console.log(`✅ Job completed [${queueName}]:`, job.id);
    });

    worker.on('failed', (job, err) => {
      console.error(`❌ Job failed [${queueName}]:`, job?.id, err);
    });

    worker.on('error', (err) => {
      console.error(`❌ Worker error [${queueName}]:`, err);
    });

    worker.on('stalled', (jobId) => {
      console.warn(`⚠️ Job stalled [${queueName}]:`, jobId);
    });

    worker.on('active', (job) => {
      console.log(`🔄 Job active [${queueName}]:`, job.id);
    });

    worker.on('closing', () => {
      console.log(`🛑 Worker closing [${queueName}]`);
    });

    worker.on('closed', () => {
      console.log(`✅ Worker closed [${queueName}]`);
    });
  }

  /**
   * Close a specific worker
   * Waits for current jobs to complete before closing
   */
  async closeWorker(queueName: string): Promise<void> {
    const entry = this.workers.get(queueName);
    if (entry) {
      try {
        await entry.worker.close();
        this.workers.delete(queueName);
        console.log(`✅ Worker closed: ${queueName}`);
      } catch (error) {
        console.error(`❌ Error closing worker [${queueName}]:`, error);
        this.workers.delete(queueName);
      }
    }
  }

  /**
   * Close all workers
   * Waits for current jobs to complete before closing
   */
  async closeAll(): Promise<void> {
    const closePromises = Array.from(this.workers.keys()).map((name) =>
      this.closeWorker(name)
    );
    await Promise.all(closePromises);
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
  }
}

// Singleton instance
const workerFactory = new WorkerFactory();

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

