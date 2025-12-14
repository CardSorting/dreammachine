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

  console.log(`[ImageGenerationProcessor] Processing job ${job.id} for story ${jobData.storyId}, page ${jobData.pageIndex}`);
  console.log(`[ImageGenerationProcessor] Job data:`, {
    storyId: jobData.storyId,
    pageIndex: jobData.pageIndex,
    format: jobData.format,
    priority: jobData.priority,
    imagePrompt: jobData.imagePrompt?.substring(0, 50) + '...',
    styleModifier: jobData.styleModifier,
  });

  try {
    // Create dependencies
    const imageService = createServerImageService();
    console.log(`[ImageGenerationProcessor] Image service created successfully`);

    // Create orchestrator with dependencies
    const orchestrator = new ImageGenerationOrchestrator(
      {
        imageService,
      },
      job
    );

    console.log(`[ImageGenerationProcessor] Orchestrator created, executing workflow...`);
    
    // Execute the workflow
    const result = await orchestrator.execute(jobData);
    
    console.log(`[ImageGenerationProcessor] Job ${job.id} completed:`, {
      success: result.success,
      hasImageUrl: !!result.imageUrl,
      error: result.error,
    });

    return result;
  } catch (error) {
    console.error(`[ImageGenerationProcessor] Unexpected error processing job ${job.id}:`, error);
    if (error instanceof Error) {
      console.error(`[ImageGenerationProcessor] Error stack:`, error.stack);
    }
    
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
      pageIndex: jobData.pageIndex,
    };
  }
}
