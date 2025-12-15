/**
 * Bootstrap Service
 * 
 * Handles worker bootstrapping and shutdown
 * 
 * @module lib/workers/services/BootstrapService
 */

import type { IBootstrapService, IWorkerLifecycleManager, IConnectionManager } from '../core/interfaces';
import type {
  BootstrapConfig,
  BootstrapResult,
  ShutdownOptions,
  WorkerConfig,
  WorkerInstance,
} from '../core/types';
import type Redis from 'ioredis';
import { QUEUE_NAMES } from '../../queues/types';
import { WorkerLifecycleState } from '../core/types';
import {
  validateConnectionConfig,
  BootstrapError,
  formatErrorForLogging,
} from '../utils';
import { createLogger } from '../logger';

const logger = createLogger('bootstrap');

/**
 * Bootstrap Service Implementation
 */
export class BootstrapService implements IBootstrapService {
  private workers: WorkerInstance[] = [];

  constructor(
    private readonly lifecycleManager: IWorkerLifecycleManager,
    private readonly connectionManager: IConnectionManager
  ) {}

  /**
   * Bootstrap all workers
   */
  async bootstrap(config: BootstrapConfig): Promise<BootstrapResult> {
    logger.info('Bootstrapping workers', {
      processType: config.processType ?? 'worker',
      pid: process.pid,
    });

    // Validate connection config
    validateConnectionConfig({
      redisUrl: config.redisUrl,
      ...config.connectionConfig,
    });

    // Get Redis connection
    logger.info('Initializing Redis connection...');
    const redisConnection = await this.connectionManager.getConnection({
      redisUrl: config.redisUrl,
      connectionType: 'bullmq',
      ...config.connectionConfig,
    });
    logger.info('Redis connection ready');

    // Define workers to create
    const queueNames = [
      QUEUE_NAMES.IMAGE_GENERATION,
      QUEUE_NAMES.STORY_GENERATION,
    ];

    const workers: WorkerInstance[] = [];

    // Create workers
    for (const queueName of queueNames) {
      try {
        const processor = await this.loadProcessor(queueName);

        const workerConfig: WorkerConfig = {
          queueName,
          processor,
          options: config.workerOptionsOverrides,
        };

        const instance = await this.lifecycleManager.createWorker(workerConfig);
        await this.lifecycleManager.startWorker(instance);

        workers.push(instance);
      } catch (error) {
        logger.error('Failed to create worker', {
          queue: queueName,
          error: formatErrorForLogging(error),
        });
        // Continue with other workers - one failure shouldn't stop all
      }
    }

    if (workers.length === 0) {
      throw new BootstrapError('No workers were created successfully');
    }

    this.workers = workers;

    // Create shutdown function
    const shutdown = async (options?: ShutdownOptions) => {
      await this.shutdown(options);
    };

    logger.info('Workers bootstrapped successfully', {
      workerCount: workers.length,
      queues: workers.map((w) => w.metadata.queueName),
    });

    return {
      workers,
      redisConnection,
      shutdown,
    };
  }

  /**
   * Shutdown all workers
   */
  async shutdown(options?: ShutdownOptions): Promise<void> {
    logger.info('Shutting down workers...', {
      workerCount: this.workers.length,
      timeoutMs: options?.timeoutMs,
      force: options?.force,
    });

    // Stop all workers
    const shutdownPromises = this.workers.map(async (instance) => {
      const queueName = instance.metadata.queueName;
      try {
        await this.lifecycleManager.stopWorker(instance, options);
        logger.info('Worker closed', { queue: queueName });
      } catch (error) {
        logger.error('Error closing worker', {
          queue: queueName,
          error: formatErrorForLogging(error),
        });
      }
    });

    await Promise.allSettled(shutdownPromises);

    // Clear workers list
    this.workers = [];

    logger.info('Workers shutdown complete');
  }

  /**
   * Load processor dynamically to avoid loading Next.js deps at startup
   */
  private async loadProcessor(queueName: string) {
    switch (queueName) {
      case QUEUE_NAMES.IMAGE_GENERATION: {
        const { imageGenerationProcessor } = await import(
          '../../queues/processors/image/imageGenerationProcessor'
        );
        return imageGenerationProcessor;
      }

      case QUEUE_NAMES.STORY_GENERATION: {
        const { storyProcessor } = await import(
          '../../queues/processors/story/storyProcessor'
        );
        return storyProcessor;
      }

      default:
        throw new BootstrapError(`Unknown queue: ${queueName}`, { queueName });
    }
  }
}
