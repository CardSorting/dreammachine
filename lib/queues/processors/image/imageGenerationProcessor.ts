/**
 * Image Generation Processor
 * BullMQ processor function for image generation jobs
 * Thin adapter that delegates to ImageGenerationOrchestrator
 * 
 * Features:
 * - Deduplication to prevent processing same image twice
 * - Completion tracking for story-level finality
 * - Structured logging for observability
 * 
 * @module lib/queues/processors/image/imageGenerationProcessor
 */

import type { Job } from 'bullmq';
import type {
  ImageGenerationJobData,
  ImageGenerationJobResult,
} from '../../types';
import { ImageGenerationOrchestrator } from './imageGenerationOrchestrator';
import { getPooledServerImageService } from '../../../../services/image-generation/server/ServicePool';
import { extractErrorMessage } from '../../../../services/shared/errors/VideoGenerationErrors';
import { loggers } from '../../../../services/shared/logging';
import { getJobDeduplicator } from '../../../../services/shared/deduplication';

const logger = loggers.imageProcessor;
const deduplicator = getJobDeduplicator();

/**
 * Process an image generation job
 * This is the entry point for BullMQ workers
 * 
 * Follows the Processor pattern:
 * 1. Check for duplicate job (skip if already processing)
 * 2. Extract job data
 * 3. Create dependencies
 * 4. Delegate to orchestrator
 * 5. Clear deduplication on completion
 * 6. Return result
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
  
  // Step 1: Check for duplicate job
  const dedupResult = await deduplicator.checkAndRegister(
    jobData.storyId,
    jobData.pageIndex,
    jobData.imagePrompt,
    jobData.format,
    job.id || ''
  );

  if (!dedupResult.isNew) {
    // This is a duplicate job - skip processing
    logger.info('Skipping duplicate job', {
      ...context,
      existingJobId: dedupResult.existingJobId,
    });
    
    return {
      success: true,
      pageIndex: jobData.pageIndex,
      // Note: No imageUrl - the original job will provide it
    };
  }

  logger.debug('Job data', {
    ...context,
    imagePrompt: jobData.imagePrompt?.substring(0, 50) + '...',
    styleModifier: jobData.styleModifier,
    priority: jobData.priority,
  });

  try {
    // Get pooled service instance (more efficient than creating new each time)
    const imageService = getPooledServerImageService();
    logger.debug('Image service acquired from pool', context);

    // Create orchestrator with dependencies
    const orchestrator = new ImageGenerationOrchestrator(
      { imageService },
      job
    );

    logger.debug('Orchestrator created, executing workflow', context);
    
    // Execute the workflow
    const result = await orchestrator.execute(jobData);
    
    // Clear deduplication on completion (allow future regeneration if needed)
    await deduplicator.clear(dedupResult.deduplicationKey);
    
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
    
    // Clear deduplication on error (allow retry)
    await deduplicator.clear(dedupResult.deduplicationKey);
    
    return {
      success: false,
      error: errorMessage,
      pageIndex: jobData.pageIndex,
    };
  }
}
