/**
 * Generation Resolution Strategy
 * Triggers on-demand image generation when cache misses
 * 
 * @module services/imageBufferService/resolution/strategies/GenerationResolutionStrategy
 */

import type { Story } from '../../../../types';
import type { ImageSourceResult, ImageFormat } from '../../types';
import type { IClientImageService } from '../../interfaces/IClientImageService';
import type { IUnifiedImageCache } from '../../interfaces/IUnifiedImageCache';
import { CacheKeyGenerator } from '../../CacheKeyGenerator';
import { isAborted, withTimeout } from '../../core/ImageGenerationUtils';
import { getImageGenerationConfig } from '../../config/ImageGenerationConfig';

/**
 * Strategy for resolving images through generation
 */
export class GenerationResolutionStrategy {
  private readonly generationConfig = getImageGenerationConfig();

  constructor(
    private readonly generationService: IClientImageService,
    private readonly cache: IUnifiedImageCache,
    private readonly styleModifier: string
  ) {}

  /**
   * Attempt to resolve image through generation
   * 
   * @param page - Story page
   * @param index - Page index
   * @param storyId - Story ID (required for generation)
   * @param preferredFormat - Preferred image format
   * @param abortSignal - Optional abort signal
   * @returns Resolved image source or null if generation fails
   */
  async resolve(
    page: Story['pages'][0],
    index: number,
    storyId: string | undefined,
    preferredFormat: ImageFormat,
    abortSignal?: AbortSignal
  ): Promise<ImageSourceResult | null> {
    // Check abort signal before starting generation
    if (isAborted(abortSignal)) {
      return null;
    }

    // Validate story ID is available (required for queue-based generation)
    if (!storyId) {
      console.warn(`Cannot generate image for page ${index}: story ID is required for queue-based generation`);
      return null;
    }

    const cacheKey = CacheKeyGenerator.generate({
      index,
      imagePrompt: page.imagePrompt,
      format: preferredFormat,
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
            format: preferredFormat,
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
      await this.cache.set(cacheKey, generatedUrl, storyId, index, preferredFormat, promptHash);

      // Update story object
      if (preferredFormat === 'portrait') {
        page.imageDataPortrait = generatedUrl;
      } else {
        page.imageData = generatedUrl;
      }

      return {
        imageData: generatedUrl,
        format: preferredFormat,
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
}
