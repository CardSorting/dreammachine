/**
 * Page Data Resolution Strategy
 * Resolves images from page.imageData or page.imageDataPortrait
 * 
 * @module services/imageBufferService/resolution/strategies/PageDataResolutionStrategy
 */

import type { Story } from '../../../../types';
import type { ImageSourceResult } from '../../types';
import { FormatResolver } from '../FormatResolver';
import { CacheKeyGenerator } from '../../CacheKeyGenerator';

/**
 * Strategy for resolving images from page data
 */
export class PageDataResolutionStrategy {
  constructor(private readonly formatResolver: FormatResolver) {}

  /**
   * Attempt to resolve image from page data
   * 
   * @param page - Story page
   * @param index - Page index
   * @param preferredFormat - Preferred image format
   * @returns Resolved image source or null if not found
   */
  resolve(
    page: Story['pages'][0],
    index: number,
    preferredFormat: 'portrait' | 'square'
  ): ImageSourceResult | null {
    const pageImageData = this.formatResolver.resolveFromPage(page, preferredFormat);
    
    if (!pageImageData) {
      return null;
    }

    const cacheKey = CacheKeyGenerator.generate({
      index,
      imagePrompt: page.imagePrompt,
      format: pageImageData.format,
    });

    return {
      imageData: pageImageData.data,
      format: pageImageData.format,
      wasGenerated: false,
      cacheKey,
    };
  }
}
