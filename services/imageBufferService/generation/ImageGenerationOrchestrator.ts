/**
 * Image Generation Orchestrator
 * Handles image generation, caching, and story updates
 * Separates generation logic from resolution logic
 * 
 * @module services/imageBufferService/generation/ImageGenerationOrchestrator
 */

import type { Story } from '../../../types';
import type { ImageFormat, ImageSourceResult } from '../types';
import type { IUnifiedImageCache } from '../interfaces/IUnifiedImageCache';
import type { IClientImageService } from '../interfaces/IClientImageService';
import { CacheKeyGenerator } from '../CacheKeyGenerator';
import { isAborted, withTimeout } from '../core/ImageGenerationUtils';
import { getImageGenerationConfig } from '../config/ImageGenerationConfig';

/**
 * Image generation orchestrator
 * Handles generation, caching, and story updates
 */
export class ImageGenerationOrchestrator {
  private readonly generationConfig = getImageGenerationConfig();

  constructor(
    private readonly generationService: IClientImageService,
    private readonly cache: IUnifiedImageCache,
    private readonly styleModifier: string
  ) {}

  /**
   * Generate image and cache it
   * Updates story object and all cache layers
   * 
   * @param page - Story page
   * @param index - Page index
   * @param storyId - Story ID
   * @param format - Image format
   * @param abortSignal - Optional abort signal
   * @returns Generated image source result or null if generation fails
   */
  async generateAndCache(
    page: Story['pages'][0],
    index: number,
    storyId: string,
    format: ImageFormat,
    abortSignal?: AbortSignal
  ): Promise<ImageSourceResult | null> {
    // Check abort signal before starting generation
    if (isAborted(abortSignal)) {
      return null;
    }

    const cacheKey = CacheKeyGenerator.generate({
      index,
      imagePrompt: page.imagePrompt,
      format,
    });

    try {
      // Generate image using queue-based service
      const result = await withTimeout(
        this.generationService.generateImage(
          {
            storyId,
            pageIndex: index,
            imagePrompt: page.imagePrompt,
            styleModifier: this.styleModifier,
            format,
            priority: 'medium',
          },
          {
            abortSignal,
            waitForCompletion: true,
            timeout: this.generationConfig.generationTimeout,
          }
        ),
        this.generationConfig.generationTimeout,
        abortSignal
      );

      if (!result || !result.imageUrl) {
        return null;
      }

      const generatedUrl = result.imageUrl;

      // Write URL to all cache layers
      const promptHash = CacheKeyGenerator.hashPrompt(page.imagePrompt);
      await this.cache.set(cacheKey, generatedUrl, storyId, index, format, promptHash);

      // Update story object
      this.updateStoryCache(page, format, generatedUrl);

      return {
        imageData: generatedUrl,
        format,
        wasGenerated: true,
        cacheKey,
      };
    } catch (error) {
      // Check if it was an abort or timeout
      if (isAborted(abortSignal)) {
        return null;
      }
      if (error instanceof Error && (error.message.includes('timeout') || error.message.includes('aborted'))) {
        console.warn(`Image generation ${error.message} for page ${index}`);
        return null;
      }
      console.error(`Failed to generate image for page ${index}`, error);
      return null;
    }
  }

  /**
   * Update story object with generated image URL
   * 
   * @param page - Story page
   * @param format - Image format
   * @param url - Image URL
   */
  private updateStoryCache(
    page: Story['pages'][0],
    format: ImageFormat,
    url: string
  ): void {
    if (format === 'portrait') {
      page.imageDataPortrait = url;
    } else {
      page.imageData = url;
    }
  }
}
