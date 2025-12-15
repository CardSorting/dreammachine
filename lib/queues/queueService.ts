// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Queue service can only be used on the server');
}

import type {
  StoryGenerationJobData,
  ImageGenerationJobData,
  JobStatusResponse,
} from './types';
import { QUEUE_NAMES } from './types';
import { randomUUID } from 'crypto';
import { buildJobOptions } from './builders/jobOptions';
import { getQueueManager } from './core/QueueManager';
import { getStoryQueueStrategy } from './strategies/StoryQueueStrategy';
import { getImageQueueStrategy } from './strategies/ImageQueueStrategy';
import type { JobsOptions } from 'bullmq';
import type { CancelResult, QueueStats, CleanOptions } from './repository/interfaces';

/**
 * Generic queue service using QueueManager
 * Provides unified API for all queue operations
 */

/**
 * Generic enqueue function
 * Works for all queue types
 * 
 * @param queueName - Queue name
 * @param data - Job data
 * @param options - Job options
 * @returns Job ID
 */
export async function enqueue<TData = any, TResult = any>(
  queueName: string,
  data: TData,
  options?: Partial<JobsOptions>
): Promise<string> {
  const queueManager = getQueueManager();
  
  // Generate job ID if not provided
  const jobId = options?.jobId || randomUUID();
  
  // Merge job ID into options
  const jobOptions: Partial<JobsOptions> = {
    ...options,
    jobId,
  };
  
  return queueManager.enqueue<TData, TResult>(queueName, data, jobOptions);
}

/**
 * Generic get status function
 * Works for all queues
 * 
 * @param queueName - Queue name
 * @param jobId - Job ID
 * @returns Job status or null if not found
 */
export async function getStatus<TResult = any>(
  queueName: string,
  jobId: string
): Promise<JobStatusResponse<TResult> | null> {
  const queueManager = getQueueManager();
  return queueManager.getStatus<TResult>(queueName, jobId);
}

/**
 * Generic cancel function
 * Works for all queues
 * 
 * @param queueName - Queue name
 * @param jobId - Job ID
 * @returns Cancellation result
 */
export async function cancel(
  queueName: string,
  jobId: string
): Promise<CancelResult> {
  const queueManager = getQueueManager();
  return queueManager.cancel(queueName, jobId);
}

/**
 * Generic get stats function
 * Works for all queues
 * 
 * @param queueName - Queue name
 * @returns Queue statistics
 */
export async function getStats(queueName: string): Promise<QueueStats> {
  const queueManager = getQueueManager();
  return queueManager.getStats(queueName);
}

/**
 * Generic clean function
 * Works for all queues
 * 
 * @param queueName - Queue name
 * @param options - Cleanup options
 * @returns Number of jobs removed
 */
export async function clean(
  queueName: string,
  options: CleanOptions
): Promise<number> {
  const queueManager = getQueueManager();
  return queueManager.clean(queueName, options);
}

/**
 * Type-safe convenience methods using Strategy pattern
 */

/**
 * Enqueue story generation job
 * Type-safe convenience method
 * 
 * @param jobData - Story generation job data
 * @returns Job ID
 */
export async function enqueueStory(
  jobData: Omit<StoryGenerationJobData, 'jobId'>
): Promise<string> {
  const strategy = getStoryQueueStrategy();
  const jobId = randomUUID();
  
  const fullJobData: StoryGenerationJobData = {
    ...jobData,
    jobId,
  } as StoryGenerationJobData;
  
  const jobOptions = buildJobOptions()
    .withJobId(jobId)
    .withPriority(0)
    .build();
  
  return strategy.enqueue(fullJobData, jobOptions);
}

/**
 * Enqueue image generation job
 * Type-safe convenience method
 * 
 * @param jobData - Image generation job data
 * @returns Job ID
 */
export async function enqueueImage(
  jobData: Omit<ImageGenerationJobData, 'jobId'>
): Promise<string> {
  const strategy = getImageQueueStrategy();
  const jobId = randomUUID();
  
  const fullJobData: ImageGenerationJobData = {
    ...jobData,
    jobId,
  };
  
  return strategy.enqueue(fullJobData);
}
