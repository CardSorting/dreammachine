/**
 * Queue Repository Implementation
 * Generic repository for all queue operations eliminating duplication
 * Implements Repository pattern for type-safe queue operations
 * 
 * @module lib/queues/repository/QueueRepository
 */

import type { Queue, JobsOptions } from 'bullmq';
import type {
  IQueueRepository,
  QueueStats,
  CancelResult,
  CleanOptions,
  CleanResult,
} from './interfaces';
import type { JobStatusResponse } from '../types';
import { getJobStatus } from '../core/JobStatusHandler';
import { cancelJob } from '../core/JobCancelHandler';
import { randomUUID } from 'crypto';
import { getLogger, getMetrics } from '../observability';

/**
 * Queue Repository Implementation
 * Single source of truth for all queue operations
 * 
 * @template TData - Job data type
 * @template TResult - Job result type
 */
export class QueueRepository<TData = any, TResult = any>
  implements IQueueRepository<TData, TResult>
{
  /**
   * Queue name
   */
  readonly queueName: string;

  /**
   * Underlying BullMQ queue instance
   */
  readonly queue: Queue<TData, TResult>;

  private readonly logger = getLogger();
  private readonly metrics = getMetrics();

  /**
   * Create a new queue repository
   * 
   * @param queue - BullMQ queue instance
   * @param queueName - Queue name
   */
  constructor(queue: Queue<TData, TResult>, queueName: string) {
    this.queue = queue;
    this.queueName = queueName;
  }

  /**
   * Enqueue a job
   * 
   * @param data - Job data
   * @param options - Job options
   * @returns Job ID
   */
  async enqueue(
    data: TData,
    options?: Partial<JobsOptions>
  ): Promise<string> {
    // Generate job ID if not provided
    const jobId = options?.jobId || randomUUID();

    // Create job name from data if possible, otherwise use job ID
    const jobName = this.generateJobName(data, jobId);

    // Merge options with job ID
    const jobOptions: JobsOptions = {
      ...options,
      jobId,
    } as JobsOptions;

    const startTime = Date.now();

    try {
      // Add job to queue using BullMQ's add method
      // This is the critical step - it should add the job to the 'wait' list in Redis
      const job = await this.queue.add(jobName as any, data as any, jobOptions);

      const duration = Date.now() - startTime;
      const finalJobId = job.id || jobId;

      // Log successful enqueue
      this.logger.info(`Job enqueued successfully`, {
        queueName: this.queueName,
        jobId: finalJobId,
        jobName,
        duration,
      });

      // Emit metrics
      this.metrics.increment(`queue.${this.queueName}.jobs.enqueued`, 1, {
        queueName: this.queueName,
      });
      this.metrics.timing(`queue.${this.queueName}.enqueue.duration`, duration, {
        queueName: this.queueName,
      });

      return finalJobId;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      const duration = Date.now() - startTime;

      // Log error with full context
      this.logger.error(`Failed to enqueue job`, err, {
        queueName: this.queueName,
        jobId,
        jobName,
        duration,
        errorDetails: {
          message: err.message,
          stack: err.stack,
          name: err.name,
        },
      });

      // Emit error metric
      this.metrics.increment(`queue.${this.queueName}.jobs.enqueue.failed`, 1, {
        queueName: this.queueName,
        error: err.name,
      });

      throw err;
    }
  }

  /**
   * Get job status
   * Uses unified JobStatusHandler
   * 
   * @param jobId - Job ID
   * @returns Job status or null if not found
   */
  async getStatus(jobId: string): Promise<JobStatusResponse<TResult> | null> {
    return getJobStatus<TResult>(this.queue, jobId);
  }

  /**
   * Cancel a job
   * Uses unified JobCancelHandler
   * 
   * @param jobId - Job ID
   * @returns Cancellation result
   */
  async cancel(jobId: string): Promise<CancelResult> {
    return cancelJob(this.queue, jobId);
  }

  /**
   * Get queue statistics
   * Uses native BullMQ getJobCounts() for efficiency
   * 
   * @returns Queue statistics
   */
  async getStats(): Promise<QueueStats> {
    // Use native BullMQ getJobCounts() for better efficiency
    const [counts, isPaused] = await Promise.all([
      this.queue.getJobCounts(),
      this.queue.isPaused(),
    ]);

    const paused = isPaused ? 1 : 0;

    return {
      waiting: counts.waiting || 0,
      active: counts.active || 0,
      completed: counts.completed || 0,
      failed: counts.failed || 0,
      delayed: counts.delayed || 0,
      paused,
      timestamp: Date.now(),
    };
  }

  /**
   * Clean old jobs from the queue
   * Uses native BullMQ clean() method for efficiency
   * 
   * @param options - Cleanup options
   * @returns Number of jobs removed
   */
  async clean(options: CleanOptions): Promise<number> {
    const { maxAge, limit, status = 'completed' } = options;

    // Use native BullMQ clean() method for efficient bulk cleanup
    const cleaned = await this.queue.clean(maxAge, limit, status);

    return cleaned.length;
  }

  /**
   * Generate a job name from data
   * Can be overridden by subclasses for custom naming
   * 
   * @param data - Job data
   * @param jobId - Job ID
   * @returns Job name
   */
  protected generateJobName(data: TData, jobId: string): string {
    // Try to extract a meaningful name from data
    if (typeof data === 'object' && data !== null) {
      const dataObj = data as Record<string, any>;
      
      // Check for common fields that might indicate job type
      if (dataObj.type) {
        return `${dataObj.type}-${jobId}`;
      }
      
      if (dataObj.format) {
        return `${dataObj.format}-${jobId}`;
      }
    }

    // Default: use queue name and job ID
    return `${this.queueName}-${jobId}`;
  }
}
