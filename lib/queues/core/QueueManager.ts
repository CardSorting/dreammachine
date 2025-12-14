/**
 * Queue Manager
 * 
 * Central manager using Repository and Strategy patterns
 * Now with dependency injection, observability, and resilience
 * 
 * @module lib/queues/core/QueueManager
 */

import type { Queue, JobsOptions } from 'bullmq';
import type { JobStatusResponse } from '../types';
import type { QueueStats, CancelResult, CleanOptions } from '../repository/interfaces';
import { QueueRepository } from '../repository/QueueRepository';
import { getOrCreateQueueAsync } from '../factory';
import { getLogger, getMetrics, getTracer } from '../observability';
import { createRetryPolicy, type RetryPolicy } from '../resilience';
import { QueueOperationError, QueueCreationError, isRetryableError } from '../errors';

/**
 * Queue Manager Configuration
 */
export interface QueueManagerConfig {
  /**
   * Retry policy for queue operations
   */
  readonly retryPolicy?: RetryPolicy;

  /**
   * Enable observability
   */
  readonly enableObservability?: boolean;
}

/**
 * Queue Manager
 * Single entry point for all queue operations with improved error handling and observability
 */
class QueueManager {
  private repositories: Map<string, QueueRepository<any, any>> = new Map();
  private readonly logger = getLogger();
  private readonly metrics = getMetrics();
  private readonly tracer = getTracer();
  private readonly retryPolicy: RetryPolicy;

  constructor(private readonly config: QueueManagerConfig = {}) {
    this.retryPolicy = config.retryPolicy || createRetryPolicy({});
  }

  /**
   * Get or create a repository for a queue
   * 
   * @param queueName - Queue name
   * @returns Queue repository
   */
  private async getRepository<TData = any, TResult = any>(
    queueName: string
  ): Promise<QueueRepository<TData, TResult>> {
    // Return existing repository if available
    const existing = this.repositories.get(queueName);
    if (existing) {
      return existing as QueueRepository<TData, TResult>;
    }

    const span = this.tracer.startSpan('queue.getRepository', this.tracer.getCurrentContext() || undefined);
    span.setTag('queue.name', queueName);

    try {
      // Get or create queue instance (creates queue if it doesn't exist)
      // Use async version to ensure Redis connection is ready
      const queue = await getOrCreateQueueAsync<TData, TResult>(queueName);

      // Create repository
      const repository = new QueueRepository<TData, TResult>(queue, queueName);
      this.repositories.set(queueName, repository);

      this.logger.debug(`Repository created for queue: ${queueName}`, { queueName });
      span.addEvent('repository.created', { queueName });

      return repository;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      span.recordError(err);
      this.logger.error(`Failed to get repository for queue: ${queueName}`, err, { queueName });
      throw new QueueCreationError(queueName, err);
    } finally {
      span.end();
    }
  }

  /**
   * Enqueue a job with retry and observability
   * Generic method that works for all queue types
   * 
   * @param queueName - Queue name
   * @param data - Job data
   * @param options - Job options
   * @returns Job ID
   */
  async enqueue<TData = any, TResult = any>(
    queueName: string,
    data: TData,
    options?: Partial<JobsOptions>
  ): Promise<string> {
    const span = this.tracer.startSpan('queue.enqueue', this.tracer.getCurrentContext() || undefined);
    span.setTag('queue.name', queueName);
    span.setTag('job.id', options?.jobId || 'pending');

    const startTime = Date.now();

    try {
      const jobId = await this.retryPolicy.execute(
        async () => {
          const repository = await this.getRepository<TData, TResult>(queueName);
          return repository.enqueue(data, options);
        },
        isRetryableError
      );

      const duration = Date.now() - startTime;
      this.metrics.timing(`queue.${queueName}.enqueue.duration`, duration, { queueName });
      this.metrics.increment(`queue.${queueName}.jobs.enqueued`, 1, { queueName });

      span.setTag('job.id', jobId);
      span.addEvent('job.enqueued', { queueName, jobId, duration });

      return jobId;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      span.recordError(err);
      this.metrics.increment(`queue.${queueName}.jobs.enqueue.failed`, 1, { queueName });
      this.logger.error(`Failed to enqueue job in queue: ${queueName}`, err, { queueName, data });
      throw new QueueOperationError(`Failed to enqueue job in queue ${queueName}`, err);
    } finally {
      span.end();
    }
  }

  /**
   * Get job status with observability
   * Generic method that works for all queues
   * 
   * @param queueName - Queue name
   * @param jobId - Job ID
   * @returns Job status or null if not found
   */
  async getStatus<TResult = any>(
    queueName: string,
    jobId: string
  ): Promise<JobStatusResponse<TResult> | null> {
    const span = this.tracer.startSpan('queue.getStatus', this.tracer.getCurrentContext() || undefined);
    span.setTag('queue.name', queueName);
    span.setTag('job.id', jobId);

    try {
      const repository = await this.getRepository<any, TResult>(queueName);
      const status = await repository.getStatus(jobId);

      if (status) {
        span.addEvent('job.status.retrieved', { queueName, jobId, state: status.state });
      } else {
        span.addEvent('job.notFound', { queueName, jobId });
      }

      return status;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      span.recordError(err);
      this.logger.error(`Failed to get job status: ${jobId}`, err, { queueName, jobId });
      throw new QueueOperationError(`Failed to get job status for ${jobId}`, err);
    } finally {
      span.end();
    }
  }

  /**
   * Cancel a job with observability
   * Generic method that works for all queues
   * 
   * @param queueName - Queue name
   * @param jobId - Job ID
   * @returns Cancellation result
   */
  async cancel(queueName: string, jobId: string): Promise<CancelResult> {
    const span = this.tracer.startSpan('queue.cancel', this.tracer.getCurrentContext() || undefined);
    span.setTag('queue.name', queueName);
    span.setTag('job.id', jobId);

    try {
      const repository = await this.getRepository(queueName);
      const result = await repository.cancel(jobId);

      if (result.success) {
        this.metrics.increment(`queue.${queueName}.jobs.cancelled`, 1, { queueName });
        span.addEvent('job.cancelled', { queueName, jobId });
      }

      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      span.recordError(err);
      this.logger.error(`Failed to cancel job: ${jobId}`, err, { queueName, jobId });
      throw new QueueOperationError(`Failed to cancel job ${jobId}`, err);
    } finally {
      span.end();
    }
  }

  /**
   * Get queue statistics with observability
   * Generic method that works for all queues
   * 
   * @param queueName - Queue name
   * @returns Queue statistics
   */
  async getStats(queueName: string): Promise<QueueStats> {
    const span = this.tracer.startSpan('queue.getStats', this.tracer.getCurrentContext() || undefined);
    span.setTag('queue.name', queueName);

    const startTime = Date.now();

    try {
      const repository = await this.getRepository(queueName);
      const stats = await repository.getStats();

      const duration = Date.now() - startTime;
      this.metrics.timing(`queue.${queueName}.getStats.duration`, duration, { queueName });
      this.metrics.gauge(`queue.${queueName}.jobs.waiting`, stats.waiting, { queueName });
      this.metrics.gauge(`queue.${queueName}.jobs.active`, stats.active, { queueName });
      this.metrics.gauge(`queue.${queueName}.jobs.failed`, stats.failed, { queueName });

      span.addEvent('stats.retrieved', { queueName, duration });

      return stats;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      span.recordError(err);
      this.logger.error(`Failed to get stats for queue: ${queueName}`, err, { queueName });
      throw new QueueOperationError(`Failed to get stats for queue ${queueName}`, err);
    } finally {
      span.end();
    }
  }

  /**
   * Clean old jobs from a queue with observability
   * Generic method that works for all queues
   * 
   * @param queueName - Queue name
   * @param options - Cleanup options
   * @returns Number of jobs removed
   */
  async clean(queueName: string, options: CleanOptions): Promise<number> {
    const span = this.tracer.startSpan('queue.clean', this.tracer.getCurrentContext() || undefined);
    span.setTag('queue.name', queueName);
    span.setTag('clean.status', options.status || 'completed');

    try {
      const repository = await this.getRepository(queueName);
      const count = await repository.clean(options);

      this.metrics.increment(`queue.${queueName}.jobs.cleaned`, count, { queueName, status: options.status });
      span.addEvent('jobs.cleaned', { queueName, count, status: options.status });

      return count;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      span.recordError(err);
      this.logger.error(`Failed to clean queue: ${queueName}`, err, { queueName, options });
      throw new QueueOperationError(`Failed to clean queue ${queueName}`, err);
    } finally {
      span.end();
    }
  }

  /**
   * Get repository for a queue (for advanced usage)
   * 
   * @param queueName - Queue name
   * @returns Queue repository
   */
  async getRepositoryForQueue<TData = any, TResult = any>(
    queueName: string
  ): Promise<QueueRepository<TData, TResult>> {
    return this.getRepository<TData, TResult>(queueName);
  }

  /**
   * Clear all cached repositories
   */
  clearCache(): void {
    this.repositories.clear();
    this.logger.debug('Repository cache cleared');
  }
}

// Singleton instance with default configuration
const queueManager = new QueueManager();

/**
 * Get the queue manager instance
 */
export function getQueueManager(): QueueManager {
  return queueManager;
}

/**
 * Create a queue manager with custom configuration
 * Useful for testing or custom setups
 */
export function createQueueManager(config: QueueManagerConfig): QueueManager {
  return new QueueManager(config);
}

// Re-export config type
export type { QueueManagerConfig };
