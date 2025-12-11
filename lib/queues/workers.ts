import { getOrCreateWorker, closeWorker, getWorker } from './workerFactory';
import { QUEUE_NAMES } from './types';
import { processStoryGenerationJob } from './processors/storyProcessor';
import type { StoryGenerationJobData, StoryGenerationJobResult } from './types';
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

