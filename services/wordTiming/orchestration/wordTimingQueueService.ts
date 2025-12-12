/**
 * Word Timing Queue Service
 * Client-side wrapper for word timing queue operations
 * Uses server actions to avoid importing Node.js-only modules in client code
 */

import type { WordTimingJobResult, JobStatusResponse } from '@/lib/queues/types';
import type { CancelResult } from '@/lib/queues/repository/interfaces';
import type { JobsOptions } from 'bullmq';
import {
  enqueueWordTimingJobAction,
  getWordTimingJobStatusAction,
  cancelWordTimingJobAction,
} from '@/app/actions/wordTiming';

/**
 * Enqueue word timing job
 * 
 * @param audioId - Audio storage ID
 * @param storyId - Story ID
 * @param audioDuration - Audio duration in seconds
 * @param userId - User ID
 * @param languageCode - Optional language code (default: 'en-US')
 * @param options - Optional job options
 * @returns Job ID
 */
export async function enqueueWordTimingJob(
  audioId: string,
  storyId: string,
  audioDuration: number,
  userId: string,
  languageCode?: string,
  options?: Partial<JobsOptions>
): Promise<string> {
  return enqueueWordTimingJobAction(
    audioId,
    storyId,
    audioDuration,
    userId,
    languageCode,
    options
  );
}

/**
 * Get word timing job status
 * 
 * @param jobId - Job ID
 * @returns Job status or null if not found
 */
export async function getWordTimingJobStatus(
  jobId: string
): Promise<JobStatusResponse<WordTimingJobResult> | null> {
  return getWordTimingJobStatusAction(jobId);
}

/**
 * Cancel word timing job
 * 
 * @param jobId - Job ID
 * @returns Cancellation result
 */
export async function cancelWordTimingJob(
  jobId: string
): Promise<CancelResult> {
  return cancelWordTimingJobAction(jobId);
}

