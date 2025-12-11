/**
 * Image Generation Orchestrator
 * Coordinates image generation workflow for queue jobs
 * Follows the Orchestrator pattern for complex multi-step processes
 * 
 * @module lib/queues/processors/image/imageGenerationOrchestrator
 */

import type {
  ImageGenerationJobData,
  ImageGenerationJobResult,
} from '../../types';
import { ServerImageService } from '../../../../services/image-generation/server';
import type { Job } from 'bullmq';
import type { ImageGenerationJobProgress } from '../../types';

/**
 * Progress Service for Image Generation
 * Handles job progress updates with type safety
 */
class ImageProgressService {
  constructor(private readonly job: Job) {}

  /**
   * Update job progress
   */
  update(stage: ImageGenerationJobProgress['stage'], progress: number, message?: string): void {
    const progressData: ImageGenerationJobProgress = {
      stage,
      progress,
      message,
    };

    this.job.updateProgress(progressData).catch((err) => {
      console.error('Failed to update job progress:', err);
    });
  }

  /**
   * Update to queued stage
   */
  queued(): void {
    this.update('queued', 0, 'Job queued, waiting to start...');
  }

  /**
   * Update to generating stage
   */
  generating(message: string = 'Generating image with Replicate API...'): void {
    this.update('generating', 50, message);
  }

  /**
   * Update to processing stage
   */
  processing(message: string = 'Processing generated image...'): void {
    this.update('processing', 75, message);
  }

  /**
   * Update to complete stage
   */
  complete(message: string = 'Image generation complete!'): void {
    this.update('complete', 100, message);
  }
}

/**
 * Dependencies for the orchestrator
 */
export interface ImageGenerationDependencies {
  readonly imageService: ServerImageService;
}

/**
 * Image Generation Orchestrator
 * Coordinates the entire image generation process
 */
export class ImageGenerationOrchestrator {
  private readonly progressService: ImageProgressService;

  constructor(
    private readonly dependencies: ImageGenerationDependencies,
    private readonly job: Job<ImageGenerationJobData, ImageGenerationJobResult>
  ) {
    this.progressService = new ImageProgressService(job);
  }

  /**
   * Execute the full image generation workflow
   */
  async execute(jobData: ImageGenerationJobData): Promise<ImageGenerationJobResult> {
    const { storyId, pageIndex, imagePrompt, styleModifier, format } = jobData;

    try {
      // Stage 1: Queued (already set when job was created)
      this.progressService.queued();

      // Stage 2: Generate image (with Redis caching)
      this.progressService.generating(`Generating ${format} image for page ${pageIndex}...`);
      
      const imageUrl = await this.dependencies.imageService.generateImage(
        {
          imagePrompt,
          styleModifier,
          format,
        },
        {
          convertToBase64: false, // Don't convert to base64 by default (return URL)
          storyId, // Pass storyId for Redis caching
          pageIndex, // Pass pageIndex for Redis caching
        }
      );

      // Stage 3: Processing (optional - could convert to base64 here if needed)
      this.progressService.processing('Image generated successfully');

      // Stage 4: Complete
      this.progressService.complete();

      return {
        success: true,
        imageUrl,
        pageIndex,
      };
    } catch (error) {
      const errorMessage = this.extractErrorMessage(error);
      console.error(`Image generation failed for page ${pageIndex}:`, error);

      return {
        success: false,
        error: errorMessage,
        pageIndex,
      };
    }
  }

  /**
   * Extract error message from unknown error type
   * Modern error handling pattern
   */
  private extractErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    if (error && typeof error === 'object' && 'message' in error) {
      return String(error.message);
    }
    return 'Unknown error occurred during image generation';
  }
}
