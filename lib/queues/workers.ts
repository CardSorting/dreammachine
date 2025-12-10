import { getOrCreateWorker, closeWorker, getWorker } from './workerFactory';
import { QUEUE_NAMES } from './types';
import { processStoryGenerationJob } from './processors/storyProcessor';
import { processVideoProcessingJob } from './processors/videoProcessor';
import type { StoryGenerationJobData, StoryGenerationJobResult } from './types';
import type { VideoProcessingJobData, VideoProcessingJobResult } from './types';
import type { Worker } from 'bullmq';

/**
 * Initialize and start the story generation worker
 * 
 * This worker processes story generation jobs from the queue.
 * It handles both text and audio-based story generation.
 * 
 * @returns Worker instance
 */
export function startStoryWorker(): Worker<StoryGenerationJobData, StoryGenerationJobResult> {
  return getOrCreateWorker<StoryGenerationJobData, StoryGenerationJobResult>(
    QUEUE_NAMES.STORY_GENERATION,
    async (job) => {
      return await processStoryGenerationJob(job);
    }
  );
}

/**
 * Close the story worker gracefully
 * Waits for current jobs to complete before closing
 */
export async function closeStoryWorker(): Promise<void> {
  await closeWorker(QUEUE_NAMES.STORY_GENERATION);
}

/**
 * Get the current worker instance (if running)
 */
export function getStoryWorker(): Worker<StoryGenerationJobData, StoryGenerationJobResult> | null {
  return getWorker<StoryGenerationJobData, StoryGenerationJobResult>(QUEUE_NAMES.STORY_GENERATION);
}

/**
 * Reset the worker instance (useful for testing)
 * @internal
 */
export async function resetStoryWorker(): Promise<void> {
  await closeWorker(QUEUE_NAMES.STORY_GENERATION);
}

/**
 * Initialize and start the video processing worker
 * 
 * This worker processes video processing jobs from the queue.
 * It handles video extension, audio replacement, and combined operations.
 * 
 * @returns Worker instance
 */
export function startVideoProcessingWorker(): Worker<VideoProcessingJobData, VideoProcessingJobResult> {
  return getOrCreateWorker<VideoProcessingJobData, VideoProcessingJobResult>(
    QUEUE_NAMES.VIDEO_PROCESSING,
    async (job) => {
      return await processVideoProcessingJob(job);
    }
  );
}

/**
 * Close the video processing worker gracefully
 * Waits for current jobs to complete before closing
 */
export async function closeVideoProcessingWorker(): Promise<void> {
  await closeWorker(QUEUE_NAMES.VIDEO_PROCESSING);
}

/**
 * Get the current video processing worker instance (if running)
 */
export function getVideoProcessingWorker(): Worker<VideoProcessingJobData, VideoProcessingJobResult> | null {
  return getWorker<VideoProcessingJobData, VideoProcessingJobResult>(QUEUE_NAMES.VIDEO_PROCESSING);
}

/**
 * Reset the video processing worker instance (useful for testing)
 * @internal
 */
export async function resetVideoProcessingWorker(): Promise<void> {
  await closeWorker(QUEUE_NAMES.VIDEO_PROCESSING);
}
