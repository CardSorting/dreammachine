import { getOrCreateQueue, closeQueue } from './factory';
import { QUEUE_NAMES } from './types';
import type { VideoProcessingJobData, VideoProcessingJobResult } from './types';

/**
 * Get the video processing queue instance
 * 
 * This queue handles all video processing jobs (extend, replace audio, combined).
 * Jobs are automatically retried on failure with exponential backoff.
 * 
 * @returns Video processing queue instance
 */
export function getVideoProcessingQueue() {
  return getOrCreateQueue<VideoProcessingJobData, VideoProcessingJobResult>(
    QUEUE_NAMES.VIDEO_PROCESSING
  );
}

/**
 * Close the video processing queue gracefully
 * Call this during application shutdown
 */
export async function closeVideoProcessingQueue(): Promise<void> {
  await closeQueue(QUEUE_NAMES.VIDEO_PROCESSING);
}

/**
 * Reset the video processing queue instance (useful for testing)
 * @internal
 */
export async function resetVideoProcessingQueue(): Promise<void> {
  await closeQueue(QUEUE_NAMES.VIDEO_PROCESSING);
}
