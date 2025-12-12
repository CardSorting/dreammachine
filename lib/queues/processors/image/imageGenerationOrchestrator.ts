/**
 * Image Generation Orchestrator
 * Coordinates image generation workflow for queue jobs
 * Uses UnifiedImageGenerationOrchestrator for actual generation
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
import { uploadImageFromUrl } from '../../../../services/storage/storyStorage';
import { isReplicateUrl } from '../../../../utils/imageUtils';
import type { Job } from 'bullmq';

/**
 * Dependencies for the orchestrator
 */
export interface ImageGenerationDependencies {
  readonly imageService: ReturnType<typeof createServerImageService>;
}

/**
 * Image Generation Orchestrator
 * Coordinates the entire image generation process for queue jobs
 * Delegates to UnifiedImageGenerationOrchestrator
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
   */
  async execute(jobData: ImageGenerationJobData): Promise<ImageGenerationJobResult> {
    const { storyId, pageIndex, imagePrompt, styleModifier, format } = jobData;

    try {
      // Use unified orchestrator to generate image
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

      if (result.success && result.imageUrl) {
        let finalImageUrl = result.imageUrl;
        
        // If the generated URL is a Replicate URL, upload it to Supabase for permanence
        if (isReplicateUrl(result.imageUrl) && jobData.userId && storyId) {
          try {
            console.log(`[ImageGeneration] Uploading Replicate URL to Supabase for story ${storyId}, page ${pageIndex}`);
            const pageId = `page-${pageIndex}`;
            finalImageUrl = await uploadImageFromUrl(
              result.imageUrl,
              storyId,
              pageId,
              jobData.userId
            );
            console.log(`[ImageGeneration] Image uploaded to Supabase: ${finalImageUrl.substring(0, 50)}...`);
          } catch (uploadError) {
            // Log but don't fail - Supabase upload is optional, Replicate URL still works
            console.warn(`[ImageGeneration] Failed to upload to Supabase (using Replicate URL):`, uploadError);
            // Continue with Replicate URL
          }
        }
        
        return {
          success: true,
          imageUrl: finalImageUrl,
          imageBase64: result.imageBase64,
          pageIndex,
        };
      } else {
        return {
          success: false,
          error: result.error || 'Image generation failed',
          pageIndex,
        };
      }
    } catch (error) {
      const errorMessage = extractErrorMessage(error);
      console.error(`Image generation failed for page ${pageIndex}:`, error);

      return {
        success: false,
        error: errorMessage,
        pageIndex,
      };
    }
  }
}
