// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Image queue can only be used on the server');
}

import { getOrCreateQueue, closeQueue } from './factory';
import { QUEUE_NAMES } from './types';
import type { ImageGenerationJobData, ImageGenerationJobResult } from './types';

/**
 * Get the image generation queue instance
 * 
 * This queue handles all image generation jobs.
 * Jobs are automatically retried on failure with exponential backoff.
 * 
 * @returns Image generation queue instance
 */
export function getImageGenerationQueue() {
  return getOrCreateQueue<ImageGenerationJobData, ImageGenerationJobResult>(
    QUEUE_NAMES.IMAGE_GENERATION
  );
}

/**
 * Close the image generation queue gracefully
 * Call this during application shutdown
 */
export async function closeImageGenerationQueue(): Promise<void> {
  await closeQueue(QUEUE_NAMES.IMAGE_GENERATION);
}

/**
 * Reset the image generation queue instance (useful for testing)
 * @internal
 */
export async function resetImageGenerationQueue(): Promise<void> {
  await closeImageGenerationQueue();
}
