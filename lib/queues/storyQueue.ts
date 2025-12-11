// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Story queue can only be used on the server');
}

import { getOrCreateQueue, closeQueue } from './factory';
import { QUEUE_NAMES } from './types';
import type { StoryGenerationJobData, StoryGenerationJobResult } from './types';

/**
 * Get the story generation queue instance
 * 
 * This queue handles all story generation jobs (text and audio).
 * Jobs are automatically retried on failure with exponential backoff.
 * 
 * @returns Story generation queue instance
 */
export function getStoryQueue() {
  return getOrCreateQueue<StoryGenerationJobData, StoryGenerationJobResult>(
    QUEUE_NAMES.STORY_GENERATION
  );
}

/**
 * Close the story queue gracefully
 * Call this during application shutdown
 */
export async function closeStoryQueue(): Promise<void> {
  await closeQueue(QUEUE_NAMES.STORY_GENERATION);
}

/**
 * Reset the story queue instance (useful for testing)
 * @internal
 */
export async function resetStoryQueue(): Promise<void> {
  await closeQueue(QUEUE_NAMES.STORY_GENERATION);
}
