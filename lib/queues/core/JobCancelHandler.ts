/**
 * Unified job cancellation handler
 * Single implementation replacing all duplicate cancelJob/cancelImageGenerationJob functions
 * 
 * @module lib/queues/core/JobCancelHandler
 */

import type { Queue } from 'bullmq';
import type { CancelResult } from '../repository/interfaces';
import { JobNotFoundError, JobOperationError } from '../errors';
import { isTerminalState } from './JobStateMapper';
import { getJobStatus } from './JobStatusHandler';

/**
 * Cancel a job from a queue
 * Unified implementation used by all queue types
 * 
 * @param queue - BullMQ queue instance
 * @param jobId - Job ID to cancel
 * @returns Cancellation result
 */
export async function cancelJob(
  queue: Queue<any, any>,
  jobId: string
): Promise<CancelResult> {
  try {
    const job = await queue.getJob(jobId);

    if (!job) {
      return {
        success: false,
        error: 'Job not found',
      };
    }

    const state = await job.getState();

    // Check if job is already in terminal state
    if (isTerminalState(state as any)) {
      return {
        success: false,
        error: `Job already ${state}`,
      };
    }

    // Remove the job (BullMQ will handle state transitions automatically)
    await job.remove();

    return {
      success: true,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      error: errorMessage,
    };
  }
}

/**
 * Cancel multiple jobs
 * 
 * @param queue - BullMQ queue instance
 * @param jobIds - Array of job IDs to cancel
 * @returns Map of job ID to cancellation result
 */
export async function cancelJobs(
  queue: Queue<any, any>,
  jobIds: string[]
): Promise<Map<string, CancelResult>> {
  const results = new Map<string, CancelResult>();

  // Process in parallel for better performance
  const promises = jobIds.map(async (jobId) => {
    const result = await cancelJob(queue, jobId);
    return { jobId, result };
  });

  const cancellations = await Promise.all(promises);
  cancellations.forEach(({ jobId, result }) => {
    results.set(jobId, result);
  });

  return results;
}
