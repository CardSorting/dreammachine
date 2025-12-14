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

  // Input validation
  if (!jobData.storyId || !jobData.userId || jobData.pageIndex === undefined || jobData.pageIndex === null) {
    const error = 'Invalid job data: missing storyId, userId, or pageIndex';
    logger.error(error, context);
    return {
      success: false,
      error,
      pageIndex: jobData.pageIndex ?? -1,
    };
  }

  if (!jobData.imagePrompt || typeof jobData.imagePrompt !== 'string' || jobData.imagePrompt.trim() === '') {
    const error = 'Invalid job data: missing or empty imagePrompt';
    logger.error(error, context);
    return {
      success: false,
      error,
      pageIndex: jobData.pageIndex,
    };
  }

  logger.info('Processing image generation job', context);
  
  // Step 1: Check for duplicate job
  let dedupResult;
  try {
    dedupResult = await deduplicator.checkAndRegister(
      jobData.storyId,
      jobData.pageIndex,
      jobData.imagePrompt,
      jobData.format,
      job.id || ''
    );
  } catch (dedupError) {
    logger.warn('Deduplication check failed, proceeding anyway', {
      ...context,
      error: dedupError instanceof Error ? dedupError.message : String(dedupError),
    });
    // Create a dummy dedup result to allow processing to continue
    dedupResult = {
      isNew: true,
      deduplicationKey: `image:${jobData.storyId}:${jobData.pageIndex}:${jobData.format}`,
      existingJobId: null,
    };
  }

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
    try {
      await deduplicator.clear(dedupResult.deduplicationKey);
    } catch (clearError) {
      // Non-critical - log but don't fail
      logger.warn('Failed to clear deduplication key', {
        ...context,
        error: clearError instanceof Error ? clearError.message : String(clearError),
      });
    }
    
    // Validate result before returning
    if (result.success && result.imageUrl) {
      // Validate URL format
      if (!result.imageUrl.startsWith('http://') && !result.imageUrl.startsWith('https://')) {
        logger.error('Job completed but returned invalid URL format', {
          ...context,
          invalidUrl: result.imageUrl.substring(0, 100),
        });
        return {
          success: false,
          error: 'Generated URL has invalid format',
          pageIndex: result.pageIndex,
        };
      }
    }
    
    logger.info('Job processing completed', {
      ...context,
      success: result.success,
      hasImageUrl: !!result.imageUrl,
      error: result.error,
      imageUrl: result.imageUrl ? result.imageUrl.substring(0, 100) : undefined,
    });

    return result;
  } catch (error) {
    const errorMessage = extractErrorMessage(error);
    logger.error('Unexpected error processing job', error, context);
    
    // Clear deduplication on error (allow retry)
    try {
      await deduplicator.clear(dedupResult.deduplicationKey);
    } catch (clearError) {
      // Non-critical - log but don't fail
      logger.warn('Failed to clear deduplication key on error', {
        ...context,
        error: clearError instanceof Error ? clearError.message : String(clearError),
      });
    }
    
    return {
      success: false,
      error: errorMessage,
      pageIndex: jobData.pageIndex ?? -1,
    };
  }
}
