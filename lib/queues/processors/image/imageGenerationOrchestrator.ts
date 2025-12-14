/**
 * Image Generation Orchestrator
 * Coordinates image generation workflow for queue jobs
 * Uses UnifiedImageGenerationOrchestrator for actual generation
 * Refactored to use shared utilities for DRY compliance
 * 
 * @module lib/queues/processors/image/imageGenerationOrchestrator
 */

import type {
  ImageGenerationJobData,
  ImageGenerationJobResult,
} from '../../types';
import { createServerImageService } from '../../../../services/image-generation/server';
import { UnifiedImageGenerationOrchestrator } from '../../../../services/image-generation/core/UnifiedImageGenerationOrchestrator';
import { QueueProgressReporter } from '../../../../services/shared/progress/QueueProgressReporter';
import { extractErrorMessage } from '../../../../services/shared/errors/VideoGenerationErrors';
import { 
  uploadImageToPermanentStorage,
  needsPermanentStorage,
} from '../../../../services/shared/storage';
import { loggers } from '../../../../services/shared/logging';
import type { Job } from 'bullmq';

const logger = loggers.imageGeneration;

/**
 * Dependencies for the orchestrator
 */
export interface ImageGenerationDependencies {
  readonly imageService: ReturnType<typeof createServerImageService>;
}

/**
 * Image Generation Orchestrator
 * Coordinates the entire image generation process for queue jobs
 * Delegates to UnifiedImageGenerationOrchestrator for generation
 * Uses shared utilities for logging, error handling, and storage
 */
export class ImageGenerationOrchestrator {
  private readonly unifiedOrchestrator: UnifiedImageGenerationOrchestrator;

  constructor(
    private readonly dependencies: ImageGenerationDependencies,
    private readonly job: Job<ImageGenerationJobData, ImageGenerationJobResult>
  ) {
    const progressReporter = new QueueProgressReporter(job);
    
    // Create unified orchestrator with server service and progress reporter
    this.unifiedOrchestrator = new UnifiedImageGenerationOrchestrator(
      dependencies.imageService,
      undefined, // No client service
      undefined, // No cache (queue context)
      progressReporter,
      '' // Style modifier will come from job data
    );
  }

  /**
   * Execute the full image generation workflow
   * 
   * Flow:
   * 1. Generate image using UnifiedImageGenerationOrchestrator
   * 2. Upload to permanent storage if needed (Replicate URLs are temporary)
   * 3. Return result with final URL
   */
  async execute(jobData: ImageGenerationJobData): Promise<ImageGenerationJobResult> {
    const { storyId, pageIndex, imagePrompt, styleModifier, format, userId } = jobData;
    const context = { storyId, pageIndex, jobId: this.job.id, format };

    logger.info('Starting image generation workflow', context);

    try {
      // Step 1: Generate image using unified orchestrator
      logger.debug('Generating image with unified orchestrator', context);
      
      const result = await this.unifiedOrchestrator.generateImage(
        {
          imagePrompt,
          styleModifier,
          format,
          storyId,
          pageIndex,
        },
        {
          convertToBase64: false,
        }
      );

      if (!result.success || !result.imageUrl) {
        logger.error('Image generation failed', new Error(result.error), context);
        return {
          success: false,
          error: result.error || 'Image generation failed',
          pageIndex,
        };
      }

      logger.info('Image generated successfully', { ...context, stage: 'generation_complete' });

      // Step 2: Upload to permanent storage if needed
      let finalImageUrl = result.imageUrl;
      
      if (needsPermanentStorage(result.imageUrl) && userId && storyId) {
        const uploadResult = await uploadImageToPermanentStorage({
          storyId,
          pageIndex,
          userId,
          imageUrl: result.imageUrl,
        });
        
        finalImageUrl = uploadResult.finalUrl;
        
        if (uploadResult.wasUploaded) {
          logger.info('Image uploaded to permanent storage', { ...context, stage: 'storage_complete' });
        }
      }

      // Step 3: Return successful result
      logger.info('Image generation workflow completed', context);
      
      return {
        success: true,
        imageUrl: finalImageUrl,
        imageBase64: result.imageBase64,
        pageIndex,
      };
    } catch (error) {
      const errorMessage = extractErrorMessage(error);
      logger.error('Image generation workflow failed', error, context);

      return {
        success: false,
        error: errorMessage,
        pageIndex,
      };
    }
  }
}
