/**
 * Base Queue Strategy Implementation
 * Provides common implementation for all queue strategies
 * 
 * @module lib/queues/strategies/BaseQueueStrategy
 */

import type { JobsOptions } from 'bullmq';
import type { JobStatusResponse } from '../types';
import type { CancelResult, QueueStats } from '../repository/interfaces';
import type { IQueueStrategy } from './QueueStrategy';
import { getQueueManager } from '../core/QueueManager';

/**
 * Base Queue Strategy
 * Implements common queue operations using QueueManager
 * 
 * @template TData - Job data type
 * @template TResult - Job result type
 */
export abstract class BaseQueueStrategy<TData = any, TResult = any>
  implements IQueueStrategy<TData, TResult>
{
  /**
   * Queue name
   */
  abstract readonly queueName: string;

  /**
   * Queue manager instance
   */
  protected readonly queueManager = getQueueManager();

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
    return this.queueManager.enqueue<TData, TResult>(
      this.queueName,
      data,
      options
    );
  }

  /**
   * Get job status
   * 
   * @param jobId - Job ID
   * @returns Job status or null if not found
   */
  async getStatus(jobId: string): Promise<JobStatusResponse<TResult> | null> {
    return this.queueManager.getStatus<TResult>(this.queueName, jobId);
  }

  /**
   * Cancel a job
   * 
   * @param jobId - Job ID
   * @returns Cancellation result
   */
  async cancel(jobId: string): Promise<CancelResult> {
    return this.queueManager.cancel(this.queueName, jobId);
  }

  /**
   * Get queue statistics
   * 
   * @returns Queue statistics
   */
  async getStats(): Promise<QueueStats> {
    return this.queueManager.getStats(this.queueName);
  }
}
