import { getOrCreateWorker, closeWorker, getWorker } from './workerFactory';
import { QUEUE_NAMES } from './types';
import { imageGenerationProcessor } from './processors/image';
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

