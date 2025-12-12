/**
 * Word Timing Queue Service
 * Encapsulates queue operations for word timing jobs
 */

import type { WordTimingJobData, WordTimingJobResult, JobStatusResponse } from '@/lib/queues/types';
import type { CancelResult } from '@/lib/queues/repository/interfaces';
import { QUEUE_NAMES } from '@/lib/queues/types';
import { enqueue, getStatus, cancel } from '@/lib/queues/queueService';
import type { JobsOptions } from 'bullmq';
import { randomUUID } from 'crypto';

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
  const jobId = options?.jobId || randomUUID();

  const jobData: WordTimingJobData = {
    userId,
    jobId,
    audioId,
    storyId,
    audioDuration,
    languageCode,
  };

  const jobOptions: Partial<JobsOptions> = {
    ...options,
    jobId,
  };

  return enqueue<WordTimingJobData, WordTimingJobResult>(QUEUE_NAMES.WORD_TIMING, jobData, jobOptions);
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
  return getStatus<WordTimingJobResult>(QUEUE_NAMES.WORD_TIMING, jobId);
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
  return cancel(QUEUE_NAMES.WORD_TIMING, jobId);
}

