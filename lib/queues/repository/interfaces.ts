/**
 * Repository interfaces for queue operations
 * Provides type-safe abstractions for all queue operations
 * 
 * @module lib/queues/repository/interfaces
 */

import type { Queue, JobsOptions } from 'bullmq';
import type { JobStatusResponse } from '../types';

/**
 * Queue statistics interface
 */
export interface QueueStats {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
  timestamp: number;
}

/**
 * Job cancellation result
 */
export interface CancelResult {
  success: boolean;
  error?: string;
}

/**
 * Cleanup options for queue cleaning
 */
export interface CleanOptions {
  maxAge: number; // Maximum age in milliseconds
  limit: number; // Maximum number of jobs to clean
  status?: 'completed' | 'failed' | 'active' | 'waiting' | 'delayed';
}

/**
 * Clean result
 */
export interface CleanResult {
  removed: number;
  status: CleanOptions['status'];
}

/**
 * Repository interface for queue operations
 * Provides a unified interface for all queue operations
 */
export interface IQueueRepository<TData = any, TResult = any> {
  /**
   * Get the queue name
   */
  readonly queueName: string;

  /**
   * Get the underlying BullMQ queue instance
   */
  readonly queue: Queue<TData, TResult>;

  /**
   * Enqueue a job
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

  /**
   * Clean old jobs from the queue
   * 
   * @param options - Cleanup options
   * @returns Number of jobs removed
   */
  clean(options: CleanOptions): Promise<number>;
}
