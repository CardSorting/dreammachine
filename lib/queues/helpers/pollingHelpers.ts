/**
 * Polling Helpers
 * Standardized polling utilities for job completion
 * Eliminates duplicate polling implementations
 * 
 * @module lib/queues/helpers/pollingHelpers
 */

import type { JobStatusResponse } from '../types';
import { getQueueManager } from '../core/QueueManager';
import { isJobTerminal } from './statusHelpers';

/**
 * Polling options
 */
export interface PollingOptions {
  /**
   * Polling interval in milliseconds
   */
  interval?: number;

  /**
   * Maximum polling duration in milliseconds
   */
  timeout?: number;

  /**
   * Abort signal for cancellation
   */
  abortSignal?: AbortSignal;
}

/**
 * Default polling options
 */
const DEFAULT_POLLING_OPTIONS: Required<PollingOptions> = {
  interval: 2000, // 2 seconds
  timeout: 300000, // 5 minutes
  abortSignal: undefined as any,
};

/**
 * Poll for job status until terminal state
 * 
 * @param queueName - Queue name
 * @param jobId - Job ID
 * @param options - Polling options
 * @returns Final job status
 */
export async function pollJobStatus(
  queueName: string,
  jobId: string,
  options: PollingOptions = {}
): Promise<JobStatusResponse> {
  const opts = { ...DEFAULT_POLLING_OPTIONS, ...options };
  const startTime = Date.now();
  const queueManager = getQueueManager();

  while (true) {
    // Check abort signal
    if (opts.abortSignal?.aborted) {
      throw new Error('Polling aborted');
    }

    // Check timeout
    const elapsed = Date.now() - startTime;
    if (elapsed >= opts.timeout) {
      throw new Error(`Polling timeout after ${opts.timeout}ms`);
    }

    // Get job status
    const status = await queueManager.getStatus(queueName, jobId);

    if (!status) {
      throw new Error(`Job not found: ${jobId}`);
    }

    // Check if job is terminal
    if (isJobTerminal(status)) {
      return status;
    }

    // Wait before next poll
    await new Promise((resolve) => setTimeout(resolve, opts.interval));
  }
}

/**
 * Poll for job status with callback
 * 
 * @param queueName - Queue name
 * @param jobId - Job ID
 * @param onStatus - Callback for status updates
 * @param options - Polling options
 * @returns Final job status
 */
export async function pollJobStatusWithCallback(
  queueName: string,
  jobId: string,
  onStatus: (status: JobStatusResponse) => void,
  options: PollingOptions = {}
): Promise<JobStatusResponse> {
  const opts = { ...DEFAULT_POLLING_OPTIONS, ...options };
  const startTime = Date.now();
  const queueManager = getQueueManager();

  while (true) {
    // Check abort signal
    if (opts.abortSignal?.aborted) {
      throw new Error('Polling aborted');
    }

    // Check timeout
    const elapsed = Date.now() - startTime;
    if (elapsed >= opts.timeout) {
      throw new Error(`Polling timeout after ${opts.timeout}ms`);
    }

    // Get job status
    const status = await queueManager.getStatus(queueName, jobId);

    if (!status) {
      throw new Error(`Job not found: ${jobId}`);
    }

    // Call callback
    onStatus(status);

    // Check if job is terminal
    if (isJobTerminal(status)) {
      return status;
    }

    // Wait before next poll
    await new Promise((resolve) => setTimeout(resolve, opts.interval));
  }
}

/**
 * Wait for job completion (simplified polling)
 * 
 * @param queueName - Queue name
 * @param jobId - Job ID
 * @param options - Polling options
 * @returns Job result when completed
 */
export async function waitForJobCompletion<TResult = any>(
  queueName: string,
  jobId: string,
  options: PollingOptions = {}
): Promise<TResult> {
  const status = await pollJobStatus(queueName, jobId, options);

  if (status.state === 'failed') {
    throw new Error(status.error || 'Job failed');
  }

  if (status.state !== 'completed') {
    throw new Error(`Job ended in unexpected state: ${status.state}`);
  }

  if (!status.result) {
    throw new Error('Job completed but no result available');
  }

  return status.result as TResult;
}
