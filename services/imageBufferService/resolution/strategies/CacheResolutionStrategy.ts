/**
 * Cache Resolution Strategy
 * Resolves images from unified cache (Redis + resource cache)
 * 
 * @module services/imageBufferService/resolution/strategies/CacheResolutionStrategy
 */

import type { Story } from '../../../../types';
import type { ImageSourceResult, ImageFormat } from '../../types';
import type { IUnifiedImageCache } from '../../interfaces/IUnifiedImageCache';
import { FormatResolver } from '../FormatResolver';
import { CacheKeyGenerator } from '../../CacheKeyGenerator';

/**
 * Strategy for resolving images from cache
 */
export class CacheResolutionStrategy {
  constructor(
    private readonly cache: IUnifiedImageCache,
    private readonly formatResolver: FormatResolver
  ) {}

  /**
   * Attempt to resolve image from cache
   * Tries preferred format first, then fallback format if portrait preferred
   * 
   * @param page - Story page
   * @param index - Page index
   * @param storyId - Story ID (for Redis cache)
   * @param preferredFormat - Preferred image format
   * @returns Resolved image source or null if not found
   */
  async resolve(
    page: Story['pages'][0],
    index: number,
    storyId: string | undefined,
    preferredFormat: ImageFormat
  ): Promise<ImageSourceResult | null> {
    // Try cache for preferred format
    let cacheKey = CacheKeyGenerator.generate({
      index,
      imagePrompt: page.imagePrompt,
      format: preferredFormat,
    });

    const promptHash = CacheKeyGenerator.hashPrompt(page.imagePrompt);
    
    let cachedData = await this.cache.get(
      cacheKey,
      storyId,
      index,
      preferredFormat,
      promptHash
    );

    // If portrait preferred but not in cache, automatically try square cache
    if (!cachedData && preferredFormat === 'portrait') {
      const squareCacheKey = CacheKeyGenerator.generate({
        index,
        imagePrompt: page.imagePrompt,
        format: 'square',
      });

      cachedData = await this.cache.get(
        squareCacheKey,
        storyId,
        index,
        'square',
        promptHash
      );

      if (cachedData) {
        return {
          imageData: cachedData,
          format: 'square',
          wasGenerated: false,
          cacheKey: squareCacheKey,
        };
      }
    }

    if (cachedData) {
      return {
        imageData: cachedData,
        format: preferredFormat,
        wasGenerated: false,
        cacheKey,
      };
    }

    return null;
  }
}
