import { getOrCreateWorker, closeWorker, getWorker } from './workerFactory';
import { QUEUE_NAMES } from './types';
import { imageGenerationProcessor } from './processors/image/imageGenerationProcessor';
import { storyProcessor } from './processors/story/storyProcessor';
import type { Worker } from 'bullmq';

/**
 * Start image generation worker
 * Processes image generation jobs from the queue
 */
export function startImageGenerationWorker(): Worker {
  const worker = getOrCreateWorker(
    QUEUE_NAMES.IMAGE_GENERATION,
    imageGenerationProcessor
  );
  
  console.log(`✅ Image generation worker started for queue: ${QUEUE_NAMES.IMAGE_GENERATION}`);
  
  return worker;
}

/**
 * Get image generation worker instance
 */
export function getImageGenerationWorker(): Worker | null {
  return getWorker(QUEUE_NAMES.IMAGE_GENERATION);
}

/**
 * Close image generation worker
 */
export async function closeImageGenerationWorker(): Promise<void> {
  await closeWorker(QUEUE_NAMES.IMAGE_GENERATION);
}

/**
 * Start story generation worker
 * Processes story generation jobs from the queue
 */
export function startStoryGenerationWorker(): Worker {
  const worker = getOrCreateWorker(
    QUEUE_NAMES.STORY_GENERATION,
    storyProcessor
  );
  
  console.log(`✅ Story generation worker started for queue: ${QUEUE_NAMES.STORY_GENERATION}`);
  
  return worker;
}

/**
 * Get story generation worker instance
 */
export function getStoryGenerationWorker(): Worker | null {
  return getWorker(QUEUE_NAMES.STORY_GENERATION);
}

/**
 * Close story generation worker
 */
export async function closeStoryGenerationWorker(): Promise<void> {
  await closeWorker(QUEUE_NAMES.STORY_GENERATION);
}


