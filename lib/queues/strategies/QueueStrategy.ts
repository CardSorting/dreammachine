/**
 * Queue Strategy Interface
 * Strategy pattern for type-safe queue operations per queue type
 * 
 * @module lib/queues/strategies/QueueStrategy
 */

import type { JobsOptions } from 'bullmq';
import type { JobStatusResponse } from '../types';
import type { CancelResult, QueueStats } from '../repository/interfaces';

/**
 * Queue Strategy Interface
 * Provides type-safe operations for specific queue types
 * 
 * @template TData - Job data type
 * @template TResult - Job result type
 */
export interface IQueueStrategy<TData = any, TResult = any> {
  /**
   * Queue name
   */
  readonly queueName: string;

  /**
   * Enqueue a job with type-safe data
   * 
   * @param data - Job data
   * @param options - Job options
   * @returns Job ID
   */
  enqueue(data: TData, options?: Partial<JobsOptions>): Promise<string>;

  /**
   * Get job status
   * 
   * @param jobId - Job ID
   * @returns Job status or null if not found
   */
  getStatus(jobId: string): Promise<JobStatusResponse<TResult> | null>;

  /**
   * Cancel a job
   * 
   * @param jobId - Job ID
   * @returns Cancellation result
   */
  cancel(jobId: string): Promise<CancelResult>;

  /**
   * Get queue statistics
   * 
   * @returns Queue statistics
   */
  getStats(): Promise<QueueStats>;
}
