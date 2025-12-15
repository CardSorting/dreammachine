/**
 * Worker Registry Service
 * 
 * Centralized registry for managing worker instances
 * 
 * @module lib/workers/services/WorkerRegistry
 */

import type { IWorkerRegistry } from '../core/interfaces';
import type { WorkerInstance } from '../core/types';
import { createLogger } from '../logger';

const logger = createLogger('registry');

/**
 * Worker Registry Implementation
 */
export class WorkerRegistry implements IWorkerRegistry {
  private readonly workers = new Map<string, WorkerInstance>();

  /**
   * Register a worker instance
   */
  register(instance: WorkerInstance): void {
    const queueName = instance.metadata.queueName;

    if (this.workers.has(queueName)) {
      logger.warn('Worker already registered, replacing', { queue: queueName });
    }

    this.workers.set(queueName, instance);
    logger.debug('Worker registered', { queue: queueName });
  }

  /**
   * Unregister a worker instance
   */
  unregister(queueName: string): void {
    if (this.workers.delete(queueName)) {
      logger.debug('Worker unregistered', { queue: queueName });
    } else {
      logger.warn('Worker not found for unregistration', { queue: queueName });
    }
  }

  /**
   * Get worker instance by queue name
   */
  get(queueName: string): WorkerInstance | undefined {
    return this.workers.get(queueName);
  }

  /**
   * Get all registered workers
   */
  getAll(): WorkerInstance[] {
    return Array.from(this.workers.values());
  }

  /**
   * Check if worker is registered
   */
  has(queueName: string): boolean {
    return this.workers.has(queueName);
  }

  /**
   * Clear all workers
   */
  clear(): void {
    const count = this.workers.size;
    this.workers.clear();
    logger.info('All workers cleared', { count });
  }

  /**
   * Get worker count
   */
  size(): number {
    return this.workers.size;
  }
}
