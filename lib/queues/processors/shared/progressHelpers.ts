/**
 * Shared progress update utilities for video processors
 */

import type { Job } from 'bullmq';
import type { VideoProcessingJobProgress } from '../../types';

/**
 * Update job progress with standardized format
 */
export function updateJobProgress(
  job: Job,
  stage: VideoProcessingJobProgress['stage'],
  baseProgress: number,
  message: string,
  progressPercent?: number
): void {
  const progress: VideoProcessingJobProgress = {
    stage,
    progress: progressPercent !== undefined ? progressPercent : baseProgress,
    message,
  };
  
  job.updateProgress(progress).catch((err) => {
    console.error('Failed to update job progress:', err);
  });
}
