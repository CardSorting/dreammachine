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
import { needsPermanentStorage } from '../../../../services/shared/storage';
// Server-only function - import directly to avoid client bundling
import { uploadImageToPermanentStorage, type ImageUploadResult } from '../../../../services/shared/storage/ImageUploadService';
import { loggers } from '../../../../services/shared/logging';
import { getStoryImageTracker } from '../../../../services/shared/tracking';
import { buildImagePrompt } from '../../../../services/imageBufferService/core/ImageGenerationCore';
import { createImageGenerationRepository } from './repositories/imageGenerationRepository';
import type { Job } from 'bullmq';

const logger = loggers.imageGeneration;
const tracker = getStoryImageTracker();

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

    // Track generation start time for performance metrics
    const generationStartTime = Date.now();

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

      const generationTimeMs = Date.now() - generationStartTime;
      logger.info('Image generated successfully', { ...context, stage: 'generation_complete', generationTimeMs });

      // Step 2: Upload to permanent storage if needed
      // Also updates Redis cache with permanent URL for future lookups
      let finalImageUrl = result.imageUrl;
      let uploadResult: ImageUploadResult | null = null;
      
      if (needsPermanentStorage(result.imageUrl) && userId && storyId) {
        uploadResult = await uploadImageToPermanentStorage({
          storyId,
          pageIndex,
          userId,
          imageUrl: result.imageUrl,
          format,
          imagePrompt, // Pass prompt for cache key generation
        });
        
        finalImageUrl = uploadResult.finalUrl;
        
        if (uploadResult.wasUploaded) {
          logger.info('Image uploaded to permanent storage', { 
            ...context, 
            stage: 'storage_complete',
            cacheUpdated: uploadResult.cacheUpdated,
          });
        } else if (uploadResult.error) {
          // Log warning if upload failed - temporary URLs will expire
          logger.warn('Image upload failed, using temporary URL (will expire)', {
            ...context,
            error: uploadResult.error,
            isReplicateUrl: result.imageUrl.includes('replicate.delivery') || result.imageUrl.includes('replicate.com'),
          });
        }
      }

      // Step 3: Save prompt to database for audit trail and analytics
      // Non-blocking: Don't fail generation if prompt save fails
      // Only save if we have a valid URL
      if (userId && storyId && finalImageUrl) {
        try {
          // Validate URL before saving
          if (!finalImageUrl.startsWith('http://') && !finalImageUrl.startsWith('https://')) {
            logger.warn('Skipping database save: invalid image URL format', {
              ...context,
              imageUrl: finalImageUrl.substring(0, 100),
            });
          } else {
            const finalPrompt = buildImagePrompt(imagePrompt, styleModifier || '');
            const repository = createImageGenerationRepository();
            
            await repository.saveImageGeneration({
              storyId,
              userId,
              pageIndex,
              imagePrompt,
              styleModifier: styleModifier || null,
              finalPrompt,
              imageUrl: finalImageUrl,
              format,
              generationTimeMs,
            });
            
            logger.debug('Image generation saved to database', {
              ...context,
              wasUploaded: uploadResult?.wasUploaded ?? false,
              imageUrl: finalImageUrl.substring(0, 100),
            });
          }
        } catch (promptSaveError) {
          // Log but don't fail - prompt saving is non-critical
          logger.warn('Failed to save image generation to database', {
            ...context,
            error: promptSaveError instanceof Error ? promptSaveError.message : String(promptSaveError),
            imageUrl: finalImageUrl.substring(0, 100),
          });
        }
      } else {
        if (!finalImageUrl) {
          logger.warn('Skipping database save: no image URL available', context);
        }
      }

      // Step 4: Track completion for story-level finality
      await tracker.markPageCompleted(storyId, pageIndex, finalImageUrl);

      // Step 5: Return successful result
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

      // Track failure for story-level tracking
      await tracker.markPageFailed(storyId, pageIndex, errorMessage);

      return {
        success: false,
        error: errorMessage,
        pageIndex,
      };
    }
  }
}
