'use server';

/**
 * Word Timing Queue Server Actions
 * Server-side actions for word timing queue operations
 * These actions run on the server and can safely use Node.js modules like BullMQ
 */

import type { WordTimingJobResult, JobStatusResponse } from '@/lib/queues/types';
import type { CancelResult } from '@/lib/queues/repository/interfaces';
import { QUEUE_NAMES } from '@/lib/queues/types';
import { enqueue, getStatus, cancel } from '@/lib/queues/queueService';
import type { JobsOptions } from 'bullmq';
import { randomUUID } from 'crypto';

/**
 * Enqueue word timing job
 * Server action for enqueueing word timing jobs
 * 
 * @param audioId - Audio storage ID
 * @param storyId - Story ID
 * @param audioDuration - Audio duration in seconds
 * @param userId - User ID
 * @param languageCode - Optional language code (default: 'en-US')
 * @param options - Optional job options
 * @returns Job ID
 */
export async function enqueueWordTimingJobAction(
  audioId: string,
  storyId: string,
  audioDuration: number,
  userId: string,
  languageCode?: string,
  options?: Partial<JobsOptions>
): Promise<string> {
  const jobId = options?.jobId || randomUUID();

  const jobData = {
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

  return enqueue<typeof jobData, WordTimingJobResult>(QUEUE_NAMES.WORD_TIMING, jobData, jobOptions);
}

/**
 * Get word timing job status
 * Server action for getting word timing job status
 * 
 * @param jobId - Job ID
 * @returns Job status or null if not found
 */
export async function getWordTimingJobStatusAction(
  jobId: string
): Promise<JobStatusResponse<WordTimingJobResult> | null> {
  return getStatus<WordTimingJobResult>(QUEUE_NAMES.WORD_TIMING, jobId);
}

/**
 * Cancel word timing job
 * Server action for canceling word timing jobs
 * 
 * @param jobId - Job ID
 * @returns Cancellation result
 */
export async function cancelWordTimingJobAction(
  jobId: string
): Promise<CancelResult> {
  return cancel(QUEUE_NAMES.WORD_TIMING, jobId);
}

