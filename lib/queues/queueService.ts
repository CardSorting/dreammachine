import { getStoryQueue } from './storyQueue';
import type {
  StoryGenerationJobData,
  StoryGenerationJobResult,
  JobStatusResponse,
} from './types';
import { randomUUID } from 'crypto';
import { buildJobOptions } from './builders/jobOptions';

/**
 * Add a story generation job to the queue
 * 
 * @param jobData - Job data containing input and user information
 * @returns Job ID and queue instance
 */
export async function enqueueStoryGeneration(
  jobData: Omit<StoryGenerationJobData, 'jobId'>
): Promise<{ jobId: string }> {
  const queue = getStoryQueue();
  const jobId = randomUUID();

  const fullJobData: StoryGenerationJobData = {
    ...jobData,
    jobId,
  };

  // Build job options with custom job ID
  const jobOptions = buildJobOptions()
    .withJobId(jobId)
    .withPriority(0)
    .build();

  const job = await queue.add(`${jobData.type}-${jobId}`, fullJobData, jobOptions);

  return { jobId: job.id || jobId };
}

/**
 * Get job status
 * 
 * @param jobId - Job ID to check
 * @returns Job status information
 */
export async function getJobStatus(jobId: string): Promise<JobStatusResponse | null> {
  const queue = getStoryQueue();
  const job = await queue.getJob(jobId);

  if (!job) {
    return null;
  }

  const state = await job.getState();
  const progress = job.progress as any;
  const result = (await job.finished().catch(() => null)) as StoryGenerationJobResult | null;
  const failedReason = job.failedReason || undefined;

  return {
    id: job.id!,
    state,
    progress,
    result: result || undefined,
    error: failedReason,
    createdAt: job.timestamp,
    processedAt: job.processedOn || undefined,
    finishedAt: job.finishedOn || undefined,
  };
}

/**
 * Cancel a job
 * 
 * @param jobId - Job ID to cancel
 * @returns Success status
 */
export async function cancelJob(jobId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const queue = getStoryQueue();
    const job = await queue.getJob(jobId);

    if (!job) {
      return { success: false, error: 'Job not found' };
    }

    const state = await job.getState();
    if (state === 'completed' || state === 'failed') {
      return { success: false, error: `Job already ${state}` };
    }

    await job.remove();
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Get queue statistics
 * 
 * @returns Queue statistics
 */
export async function getQueueStats(): Promise<{
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
}> {
  const queue = getStoryQueue();
  const [waiting, active, completed, failed, delayed, isPaused] = await Promise.all([
    queue.getWaitingCount(),
    queue.getActiveCount(),
    queue.getCompletedCount(),
    queue.getFailedCount(),
    queue.getDelayedCount(),
    queue.isPaused(),
  ]);
  
  const paused = isPaused ? 1 : 0;

  return {
    waiting,
    active,
    completed,
    failed,
    delayed,
    paused,
  };
}

/**
 * Clean old jobs from the queue
 * 
 * @param maxAge - Maximum age in seconds for completed jobs to keep
 * @returns Number of jobs removed
 */
export async function cleanOldJobs(maxAge: number = 24 * 60 * 60): Promise<number> {
  const queue = getStoryQueue();
  const jobs = await queue.getJobs(['completed', 'failed'], 0, 1000);

  let removed = 0;
  const cutoffTime = Date.now() - maxAge * 1000;

  for (const job of jobs) {
    const finishedOn = job.finishedOn || job.timestamp;
    if (finishedOn && finishedOn < cutoffTime) {
      await job.remove();
      removed++;
    }
  }

  return removed;
}
