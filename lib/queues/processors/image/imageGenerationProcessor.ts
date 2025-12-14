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
import { extractErrorMessage } from '../../../../services/shared/errors/VideoGenerationErrors';
import { loggers } from '../../../../services/shared/logging';

const logger = loggers.imageProcessor;

/**
 * Process an image generation job
 * This is the entry point for BullMQ workers
 * 
 * Follows the Processor pattern:
 * 1. Extract job data
 * 2. Create dependencies
 * 3. Delegate to orchestrator
 * 4. Return result
 * 
 * @param job - BullMQ job containing image generation data
 * @returns Image generation result
 */
export async function imageGenerationProcessor(
  job: Job<ImageGenerationJobData, ImageGenerationJobResult>
): Promise<ImageGenerationJobResult> {
  const { data: jobData } = job;
  const context = {
    jobId: job.id,
    storyId: jobData.storyId,
    pageIndex: jobData.pageIndex,
    format: jobData.format,
  };

  logger.info('Processing image generation job', context);
  logger.debug('Job data', {
    ...context,
    imagePrompt: jobData.imagePrompt?.substring(0, 50) + '...',
    styleModifier: jobData.styleModifier,
    priority: jobData.priority,
  });

  try {
    // Create dependencies using factory
    const imageService = createServerImageService();
    logger.debug('Image service created', context);

    // Create orchestrator with dependencies
    const orchestrator = new ImageGenerationOrchestrator(
      { imageService },
      job
    );

    logger.debug('Orchestrator created, executing workflow', context);
    
    // Execute the workflow
    const result = await orchestrator.execute(jobData);
    
    logger.info('Job processing completed', {
      ...context,
      success: result.success,
      hasImageUrl: !!result.imageUrl,
      error: result.error,
    });

    return result;
  } catch (error) {
    const errorMessage = extractErrorMessage(error);
    logger.error('Unexpected error processing job', error, context);
    
    return {
      success: false,
      error: errorMessage,
      pageIndex: jobData.pageIndex,
    };
  }
}
