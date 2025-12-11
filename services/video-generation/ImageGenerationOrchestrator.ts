/**
 * Image Generation Orchestrator for Video Generation
 * Orchestrates batch image generation for video flow
 * Handles parallel batch processing, progress reporting, and error handling
 * 
 * @module services/video-generation/ImageGenerationOrchestrator
 */

import type { Story } from '../../types';
import type { IServerImageService, ImageGenerationParams } from '../image-generation/server/interfaces';
import { getStylePromptModifier } from '../../data/styles/registry';

/**
 * Statistics for image generation batch
 */
export interface ImageGenerationStats {
  total: number;
  successful: number;
  failed: number;
  failedPages: number[];
}

/**
 * Image Generation Orchestrator
 * Coordinates batch image generation for video stories
 */
export class ImageGenerationOrchestrator {
  constructor(
    private readonly imageService: IServerImageService,
    private readonly styleModifier: string
  ) {}

  /**
   * Generate all images for a story
   * Processes images in parallel batches for performance
   * 
   * @param story - Story to generate images for
   * @param onProgress - Optional progress callback
   * @param signal - Optional abort signal
   * @returns Generation statistics
   */
  async generateAllImages(
    story: Story,
    onProgress?: (message: string, progress: number) => void,
    signal?: AbortSignal
  ): Promise<ImageGenerationStats> {
    const totalPages = story.pages.length;
    const stats: ImageGenerationStats = {
      total: totalPages,
      successful: 0,
      failed: 0,
      failedPages: [],
    };

    if (totalPages === 0) {
      return stats;
    }

    // Batch size for parallel processing (balance between speed and rate limits)
    const BATCH_SIZE = 6;
    const batches = Math.ceil(totalPages / BATCH_SIZE);

    onProgress?.('Generating images...', 0);

    for (let batchIndex = 0; batchIndex < batches; batchIndex++) {
      // Check abort signal
      if (signal?.aborted) {
        throw new Error('Image generation aborted');
      }

      const batchStart = batchIndex * BATCH_SIZE;
      const batchEnd = Math.min(batchStart + BATCH_SIZE, totalPages);

      // Process batch in parallel
      const batchPromises = [];
      for (let i = batchStart; i < batchEnd; i++) {
        const page = story.pages[i];
        if (!page.imagePrompt) {
          stats.failed++;
          stats.failedPages.push(i);
          continue;
        }

        const promise = this.generateImageForPage(
          page,
          i,
          story.id,
          signal
        ).then((success) => {
          if (success) {
            stats.successful++;
          } else {
            stats.failed++;
            stats.failedPages.push(i);
          }
        }).catch((error) => {
          console.error(`Failed to generate image for page ${i}:`, error);
          stats.failed++;
          stats.failedPages.push(i);
        });

        batchPromises.push(promise);
      }

      // Wait for batch to complete
      await Promise.allSettled(batchPromises);

      // Update progress
      const progress = Math.round(((batchIndex + 1) / batches) * 100);
      onProgress?.(
        `Generating images... ${stats.successful}/${totalPages} complete`,
        progress
      );
    }

    // Log final statistics
    if (stats.failed > 0) {
      console.warn(
        `Image generation completed with ${stats.failed} failures out of ${totalPages} pages. ` +
        `Failed pages: ${stats.failedPages.join(', ')}`
      );
    }

    return stats;
  }

  /**
   * Generate image for a single page
   * 
   * @param page - Story page
   * @param pageIndex - Page index
   * @param storyId - Optional story ID for caching
   * @param signal - Optional abort signal
   * @returns Whether generation was successful
   */
  private async generateImageForPage(
    page: Story['pages'][0],
    pageIndex: number,
    storyId: string | undefined,
    signal?: AbortSignal
  ): Promise<boolean> {
    if (signal?.aborted) {
      return false;
    }

    try {
      // Generate portrait format for video (9:16 aspect ratio)
      const params: ImageGenerationParams = {
        imagePrompt: page.imagePrompt,
        styleModifier: this.styleModifier,
        format: 'portrait',
      };

      const imageUrl = await this.imageService.generateImage(
        params,
        {
          convertToBase64: false,
          storyId,
          pageIndex,
        }
      );

      // Update page with generated image URL
      page.imageDataPortrait = imageUrl;

      return true;
    } catch (error) {
      console.error(`Image generation failed for page ${pageIndex}:`, error);
      return false;
    }
  }
}
