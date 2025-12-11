/**
 * @deprecated Video processing queue has been removed
 * This file is kept for compatibility but all functions are no-ops
 */

import type { VideoProcessingJobData, VideoProcessingJobResult } from './types';
import type { Queue } from 'bullmq';

/**
 * @deprecated Video processing queue has been removed
 */
export function getVideoProcessingQueue(): Queue<VideoProcessingJobData, VideoProcessingJobResult> | null {
  return null;
}

/**
 * @deprecated Video processing queue has been removed
 */
export async function closeVideoProcessingQueue(): Promise<void> {
  // No-op
}

/**
 * @deprecated Video processing queue has been removed
 */
export async function resetVideoProcessingQueue(): Promise<void> {
  // No-op
}
