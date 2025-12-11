/**
 * Unified job status handler
 * Single implementation replacing all duplicate getJobStatus/getImageGenerationJobStatus functions
 * 
 * @module lib/queues/core/JobStatusHandler
 */

import type { Queue, Job } from 'bullmq';
import type { JobStatusResponse } from '../types';
import { mapJobState } from './JobStateMapper';

/**
 * Get job status from a queue
 * Unified implementation used by all queue types
 * 
 * @param queue - BullMQ queue instance
 * @param jobId - Job ID
 * @returns Job status or null if not found
 */
export async function getJobStatus<TResult = any>(
  queue: Queue<any, TResult>,
  jobId: string
): Promise<JobStatusResponse<TResult> | null> {
  const job = await queue.getJob(jobId);

  if (!job) {
    return null;
  }

  const rawState = await job.getState();
  const progress = job.progress as any;

  // Get result from returnvalue if job is completed
  const result: TResult | undefined =
    rawState === 'completed' && job.returnvalue
      ? (job.returnvalue as TResult)
      : undefined;

  const failedReason = job.failedReason || undefined;

  // Map BullMQ states to our JobStatusResponse state type
  const state = mapJobState(rawState as any);

  return {
    id: job.id!,
    state,
    progress,
    result: result as any,
    error: failedReason,
    createdAt: job.timestamp,
    processedAt: job.processedOn || undefined,
    finishedAt: job.finishedOn || undefined,
  };
}

/**
 * Get multiple job statuses
 * 
 * @param queue - BullMQ queue instance
 * @param jobIds - Array of job IDs
 * @returns Map of job ID to status (null if not found)
 */
export async function getJobStatuses<TResult = any>(
  queue: Queue<any, TResult>,
  jobIds: string[]
): Promise<Map<string, JobStatusResponse<TResult> | null>> {
  const results = new Map<string, JobStatusResponse<TResult> | null>();

  // Process in parallel for better performance
  const promises = jobIds.map(async (jobId) => {
    const status = await getJobStatus(queue, jobId);
    return { jobId, status };
  });

  const statuses = await Promise.all(promises);
  statuses.forEach(({ jobId, status }) => {
    results.set(jobId, status);
  });

  return results;
}
