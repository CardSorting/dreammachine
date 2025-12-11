/**
 * Shared progress update utilities for queue processors
 */

import type { Job } from 'bullmq';
import type { StoryGenerationJobProgress, ImageGenerationJobProgress } from '../../types';

/**
 * Generic progress type
 */
type JobProgress = StoryGenerationJobProgress | ImageGenerationJobProgress;

/**
 * Update job progress with standardized format
 */
export function updateJobProgress(
  job: Job,
  stage: JobProgress['stage'],
  baseProgress: number,
  message: string,
  progressPercent?: number
): void {
  const progress: JobProgress = {
    stage: stage as any,
    progress: progressPercent !== undefined ? progressPercent : baseProgress,
    message,
  } as JobProgress;
  
  job.updateProgress(progress).catch((err) => {
    console.error('Failed to update job progress:', err);
  });
}
