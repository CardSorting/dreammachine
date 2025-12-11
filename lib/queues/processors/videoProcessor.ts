/**
 * Video Processing Job Processor
 * @deprecated Video processing has been removed. This function is kept for compatibility but will always return an error.
 */

import type { Job } from 'bullmq';
import type {
  VideoProcessingJobData,
  VideoProcessingJobResult,
} from '../types';

/**
 * Process video processing job
 * @deprecated Video processing has been removed
 */
export async function processVideoProcessingJob(
  job: Job<VideoProcessingJobData, VideoProcessingJobResult>
): Promise<VideoProcessingJobResult> {
  return {
    success: false,
    error: 'Video processing has been removed from this application',
  };
}
