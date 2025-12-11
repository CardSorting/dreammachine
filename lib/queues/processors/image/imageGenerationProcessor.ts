/**
 * Image Generation Processor
 * BullMQ processor function for image generation jobs
 * Thin adapter that delegates to ImageGenerationOrchestrator
 * 
 * @module lib/queues/processors/image/imageGenerationProcessor
 */

import type { Job } from 'bullmq';
import type {
  ImageGenerationJobData,
  ImageGenerationJobResult,
} from '../../types';
import { ImageGenerationOrchestrator } from './imageGenerationOrchestrator';
import { createServerImageService } from '../../../../services/image-generation/server';

/**
 * Process an image generation job
 * This is the entry point for BullMQ workers
 * 
 * @param job - BullMQ job containing image generation data
 * @returns Image generation result
 */
export async function imageGenerationProcessor(
  job: Job<ImageGenerationJobData, ImageGenerationJobResult>
): Promise<ImageGenerationJobResult> {
  const { data: jobData } = job;

  // Create dependencies
  const imageService = createServerImageService();

  // Create orchestrator with dependencies
  const orchestrator = new ImageGenerationOrchestrator(
    {
      imageService,
    },
    job
  );

  // Execute the workflow
  return await orchestrator.execute(jobData);
}
