import { getStoryQueue } from './storyQueue';
import { getVideoProcessingQueue } from './videoQueue';
import type {
  StoryGenerationJobData,
  StoryGenerationJobResult,
  VideoProcessingJobData,
  VideoProcessingJobResult,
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
  } as StoryGenerationJobData;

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

  const rawState = await job.getState();
  const progress = job.progress as any;
  
  // Get result from returnvalue if job is completed
  const result: StoryGenerationJobResult | undefined = 
    rawState === 'completed' && job.returnvalue 
      ? (job.returnvalue as StoryGenerationJobResult)
      : undefined;
  
  const failedReason = job.failedReason || undefined;

  // Map BullMQ states to our JobStatusResponse state type
  // "prioritized" maps to "waiting" as it's essentially a waiting job with priority
  const state: JobStatusResponse['state'] = 
    rawState === 'prioritized' ? 'waiting' : 
    (rawState as JobStatusResponse['state']) || 'waiting';

  return {
    id: job.id!,
    state,
    progress,
    result,
    error: failedReason,
    createdAt: job.timestamp,
    processedAt: job.processedOn || undefined,
    finishedAt: job.finishedOn || undefined,
  };
}

/**
 * Cancel a job using native BullMQ methods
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
    
    // Use native BullMQ state handling
    if (state === 'completed' || state === 'failed') {
      return { success: false, error: `Job already ${state}` };
    }

    // For active jobs, use native remove() method
    // BullMQ will handle state transitions automatically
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
 * Get queue statistics using native BullMQ getJobCounts()
 * More efficient than individual count methods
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
  
  // Use native BullMQ getJobCounts() for better efficiency
  const [counts, isPaused] = await Promise.all([
    queue.getJobCounts(),
    queue.isPaused(),
  ]);
  
  const paused = isPaused ? 1 : 0;

  return {
    waiting: counts.waiting || 0,
    active: counts.active || 0,
    completed: counts.completed || 0,
    failed: counts.failed || 0,
    delayed: counts.delayed || 0,
    paused,
  };
}

/**
 * Clean old jobs from the queue using native BullMQ clean() method
 * More efficient than manually iterating and removing jobs
 * 
 * @param maxAge - Maximum age in milliseconds for completed jobs to keep
 * @param limit - Maximum number of jobs to clean per call (default: 1000)
 * @returns Number of jobs removed
 */
export async function cleanOldJobs(
  maxAge: number = 24 * 60 * 60 * 1000, // Default: 24 hours in milliseconds
  limit: number = 1000
): Promise<number> {
  const queue = getStoryQueue();
  
  // Use native BullMQ clean() method for efficient bulk cleanup
  const [completed, failed] = await Promise.all([
    queue.clean(maxAge, limit, 'completed'),
    queue.clean(maxAge, limit, 'failed'),
  ]);

  return completed.length + failed.length;
}

/**
 * Add a video processing job to the queue
 * 
 * @param jobData - Job data containing video processing parameters
 * @returns Job ID
 */
export async function enqueueVideoProcessing(
  jobData: Omit<VideoProcessingJobData, 'jobId'>
): Promise<{ jobId: string }> {
  const queue = getVideoProcessingQueue();
  const jobId = randomUUID();

  const fullJobData: VideoProcessingJobData = {
    ...jobData,
    jobId,
  } as VideoProcessingJobData;

  // Build job options with custom job ID
  const jobOptions = buildJobOptions()
    .withJobId(jobId)
    .withPriority(0)
    .build();

  const job = await queue.add(`${jobData.type}-${jobId}`, fullJobData, jobOptions);

  return { jobId: job.id || jobId };
}

/**
 * Get video processing job status
 * 
 * @param jobId - Job ID to check
 * @returns Job status information
 */
export async function getVideoProcessingJobStatus(jobId: string): Promise<JobStatusResponse | null> {
  const queue = getVideoProcessingQueue();
  const job = await queue.getJob(jobId);

  if (!job) {
    return null;
  }

  const rawState = await job.getState();
  const progress = job.progress as any;
  
  // Get result from returnvalue if job is completed
  const result: VideoProcessingJobResult | undefined = 
    rawState === 'completed' && job.returnvalue 
      ? (job.returnvalue as VideoProcessingJobResult)
      : undefined;
  
  const failedReason = job.failedReason || undefined;

  // Map BullMQ states to our JobStatusResponse state type
  const state: JobStatusResponse['state'] = 
    rawState === 'prioritized' ? 'waiting' : 
    (rawState as JobStatusResponse['state']) || 'waiting';

  return {
    id: job.id!,
    state,
    progress,
    result,
    error: failedReason,
    createdAt: job.timestamp,
    processedAt: job.processedOn || undefined,
    finishedAt: job.finishedOn || undefined,
  };
}
