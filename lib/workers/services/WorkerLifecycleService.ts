/**
 * Worker Lifecycle Service
 * 
 * Manages worker lifecycle: creation, starting, stopping, pausing, resuming
 * 
 * @module lib/workers/services/WorkerLifecycleService
 */

import { Worker } from 'bullmq';
import type { Processor, WorkerOptions } from 'bullmq';
import type Redis from 'ioredis';
import type {
  IWorkerLifecycleManager,
  IWorkerRegistry,
  IObservabilityService,
} from '../core/interfaces';
import type {
  WorkerConfig,
  WorkerInstance,
  WorkerMetadata,
  ShutdownOptions,
} from '../core/types';
import { WorkerLifecycleState } from '../core/types';
import {
  validateWorkerConfig,
  validateWorkerOptions,
  createDefaultMetadata,
  mergeWorkerOptions,
  updateStatsOnJobCompletion,
  updateStatsOnJobFailure,
  formatErrorForLogging,
} from '../utils';
import { createLogger } from '../logger';
import { getWorkerConfig, workerConfigToOptions } from '../../queues/config';

const logger = createLogger('lifecycle');

/**
 * Worker Lifecycle Service Implementation
 */
export class WorkerLifecycleService implements IWorkerLifecycleManager {
  constructor(
    private readonly registry: IWorkerRegistry,
    private readonly observability: IObservabilityService,
    private readonly redisConnection: Redis
  ) {}

  /**
   * Create and initialize a worker
   */
  async createWorker(config: WorkerConfig): Promise<WorkerInstance> {
    // Validate configuration
    validateWorkerConfig(config);
    if (config.options) {
      validateWorkerOptions(config.options);
    }

    // Check if worker already exists
    if (this.registry.has(config.queueName)) {
      const existing = this.registry.get(config.queueName);
      if (existing) {
        logger.warn('Worker already exists, returning existing instance', {
          queue: config.queueName,
        });
        return existing;
      }
    }

    logger.info('Creating worker', { queue: config.queueName });

    // Get base configuration
    const baseConfig = getWorkerConfig(config.queueName);
    const baseOptions = workerConfigToOptions(baseConfig);

    // Merge options: base -> config.options -> overrides
    const workerOptions: WorkerOptions = mergeWorkerOptions(
      baseOptions,
      config.options
    );

    // Add connection
    workerOptions.connection = this.redisConnection;

    // Create worker instance
    const worker = new Worker(config.queueName, config.processor, workerOptions);

    // Create metadata
    const metadata: WorkerMetadata = {
      ...createDefaultMetadata(config.queueName),
      ...config.metadata,
    };

    // Set up event handlers
    this.setupEventHandlers(worker, metadata);

    // Create instance
    const instance: WorkerInstance = {
      worker,
      metadata,
    };

    // Register worker
    this.registry.register(instance);

    // Track creation
    this.observability.trackWorkerEvent('created', config.queueName, {
      concurrency: workerOptions.concurrency,
    });

    logger.info('Worker created', {
      queue: config.queueName,
      concurrency: workerOptions.concurrency,
    });

    return instance;
  }

  /**
   * Start a worker
   */
  async startWorker(instance: WorkerInstance): Promise<void> {
    if (instance.metadata.state === WorkerLifecycleState.RUNNING) {
      logger.debug('Worker already running', { queue: instance.metadata.queueName });
      return;
    }

    logger.info('Starting worker', { queue: instance.metadata.queueName });

    try {
      // Update metadata
      instance.metadata.state = WorkerLifecycleState.RUNNING;
      instance.metadata.startedAt = new Date();
      instance.metadata.lastError = undefined;

      // Worker is automatically started when created
      // This method is for explicit state management

      this.observability.trackWorkerEvent('started', instance.metadata.queueName);

      logger.info('Worker started', { queue: instance.metadata.queueName });
    } catch (error) {
      instance.metadata.state = WorkerLifecycleState.ERROR;
      instance.metadata.lastError = error instanceof Error ? error : new Error(String(error));

      this.observability.trackWorkerEvent('start_failed', instance.metadata.queueName, {
        error: formatErrorForLogging(error),
      });

      logger.error('Failed to start worker', {
        queue: instance.metadata.queueName,
        error: formatErrorForLogging(error),
      });

      throw error;
    }
  }

  /**
   * Stop a worker gracefully
   */
  async stopWorker(instance: WorkerInstance, options?: ShutdownOptions): Promise<void> {
    const timeoutMs = options?.timeoutMs ?? 30000;
    const force = options?.force ?? false;

    logger.info('Stopping worker', {
      queue: instance.metadata.queueName,
      timeoutMs,
      force,
    });

    try {
      instance.metadata.state = WorkerLifecycleState.STOPPING;

      // Close worker with timeout
      const closePromise = instance.worker.close();
      const timeoutPromise = new Promise<void>((_, reject) => {
        setTimeout(() => reject(new Error('Worker close timeout')), timeoutMs);
      });

      await Promise.race([closePromise, timeoutPromise]);

      instance.metadata.state = WorkerLifecycleState.STOPPED;
      instance.metadata.stoppedAt = new Date();

      this.observability.trackWorkerEvent('stopped', instance.metadata.queueName);

      logger.info('Worker stopped', { queue: instance.metadata.queueName });
    } catch (error) {
      if (force) {
        logger.warn('Force stopping worker', {
          queue: instance.metadata.queueName,
          error: formatErrorForLogging(error),
        });
        instance.metadata.state = WorkerLifecycleState.STOPPED;
      } else {
        instance.metadata.state = WorkerLifecycleState.ERROR;
        instance.metadata.lastError = error instanceof Error ? error : new Error(String(error));

        this.observability.trackWorkerEvent('stop_failed', instance.metadata.queueName, {
          error: formatErrorForLogging(error),
        });

        logger.error('Failed to stop worker', {
          queue: instance.metadata.queueName,
          error: formatErrorForLogging(error),
        });

        throw error;
      }
    }
  }

  /**
   * Pause a worker
   */
  async pauseWorker(instance: WorkerInstance): Promise<void> {
    logger.info('Pausing worker', { queue: instance.metadata.queueName });

    try {
      await instance.worker.pause();
      instance.metadata.state = WorkerLifecycleState.PAUSED;

      this.observability.trackWorkerEvent('paused', instance.metadata.queueName);

      logger.info('Worker paused', { queue: instance.metadata.queueName });
    } catch (error) {
      logger.error('Failed to pause worker', {
        queue: instance.metadata.queueName,
        error: formatErrorForLogging(error),
      });
      throw error;
    }
  }

  /**
   * Resume a paused worker
   */
  async resumeWorker(instance: WorkerInstance): Promise<void> {
    logger.info('Resuming worker', { queue: instance.metadata.queueName });

    try {
      await instance.worker.resume();
      instance.metadata.state = WorkerLifecycleState.RUNNING;

      this.observability.trackWorkerEvent('resumed', instance.metadata.queueName);

      logger.info('Worker resumed', { queue: instance.metadata.queueName });
    } catch (error) {
      logger.error('Failed to resume worker', {
        queue: instance.metadata.queueName,
        error: formatErrorForLogging(error),
      });
      throw error;
    }
  }

  /**
   * Get worker metadata
   */
  getMetadata(instance: WorkerInstance): WorkerMetadata {
    return { ...instance.metadata };
  }

  /**
   * Update worker metadata
   */
  updateMetadata(instance: WorkerInstance, updates: Partial<WorkerMetadata>): void {
    instance.metadata = {
      ...instance.metadata,
      ...updates,
    };
  }

  /**
   * Set up event handlers for a worker
   */
  private setupEventHandlers(worker: Worker, metadata: WorkerMetadata): void {
    const queueName = metadata.queueName;

    worker.on('completed', (job) => {
      try {
        const duration = job.finishedOn && job.processedOn
          ? job.finishedOn - job.processedOn
          : 0;

        // Update stats
        metadata.stats = updateStatsOnJobCompletion(metadata.stats, duration);

        // Track observability
        this.observability.trackJobCompleted(queueName, String(job.id), duration);

        logger.debug('Job completed', {
          queue: queueName,
          jobId: job.id,
          durationMs: duration,
        });
      } catch (error) {
        logger.error('Error in completed handler', {
          queue: queueName,
          jobId: job?.id,
          error: formatErrorForLogging(error),
        });
      }
    });

    worker.on('failed', (job, err) => {
      try {
        // Update stats
        metadata.stats = updateStatsOnJobFailure(metadata.stats);

        // Track observability
        this.observability.trackJobFailed(
          queueName,
          String(job?.id),
          err,
          job?.attemptsMade ?? 0
        );

        logger.error('Job failed', {
          queue: queueName,
          jobId: job?.id,
          error: err.message,
          attempts: job?.attemptsMade,
        });
      } catch (error) {
        logger.error('Error in failed handler', {
          queue: queueName,
          error: formatErrorForLogging(error),
        });
      }
    });

    worker.on('error', (err) => {
      try {
        metadata.state = WorkerLifecycleState.ERROR;
        metadata.lastError = err;

        this.observability.trackWorkerEvent('error', queueName, {
          error: formatErrorForLogging(err),
        });

        logger.error('Worker error', {
          queue: queueName,
          error: err.message,
          stack: err.stack,
        });
      } catch (error) {
        console.error('Critical: Error in error handler', error);
      }
    });

    worker.on('stalled', (jobId) => {
      try {
        this.observability.trackWorkerEvent('stalled', queueName, { jobId });

        logger.warn('Job stalled', {
          queue: queueName,
          jobId,
        });
      } catch (error) {
        logger.error('Error in stalled handler', {
          queue: queueName,
          error: formatErrorForLogging(error),
        });
      }
    });

    worker.on('active', (job) => {
      try {
        metadata.stats.jobsActive++;
        this.observability.trackWorkerEvent('active', queueName, { jobId: job.id });
      } catch (error) {
        // Silent error for debug handler
      }
    });

    worker.on('closing', () => {
      try {
        metadata.state = WorkerLifecycleState.STOPPING;
        this.observability.trackWorkerEvent('closing', queueName);
        logger.info('Worker closing', { queue: queueName });
      } catch (error) {
        // Silent error
      }
    });

    worker.on('closed', () => {
      try {
        metadata.state = WorkerLifecycleState.STOPPED;
        this.observability.trackWorkerEvent('closed', queueName);
        logger.info('Worker closed', { queue: queueName });
      } catch (error) {
        // Silent error
      }
    });
  }
}
