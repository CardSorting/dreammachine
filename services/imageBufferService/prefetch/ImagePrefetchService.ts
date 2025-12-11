/**
 * Image Prefetch Service
 * Handles background prefetching of alternate image formats
 * Improves cache hit rate for future requests
 * 
 * @module services/imageBufferService/prefetch/ImagePrefetchService
 */

import type { Story } from '../../../types';
import type { ImageFormat } from '../types';
import type { IUnifiedImageCache } from '../interfaces/IUnifiedImageCache';
import type { IClientImageService } from '../interfaces/IClientImageService';
import { CacheKeyGenerator } from '../CacheKeyGenerator';
import { isAborted, withTimeout } from '../core/ImageGenerationUtils';
import { getImageGenerationConfig } from '../config/ImageGenerationConfig';

/**
 * Image prefetch service
 * Handles background prefetching of alternate formats
 */
export class ImagePrefetchService {
  private readonly generationConfig = getImageGenerationConfig();
  private readonly prefetchTimeout = 30000; // 30 seconds for prefetch

  constructor(
    private readonly generationService: IClientImageService,
    private readonly cache: IUnifiedImageCache,
    private readonly styleModifier: string
  ) {}

  /**
   * Prefetch the alternate format (square/portrait) when one format is generated
   * Improves cache hit rate for future requests
   * 
   * @param page - Story page
   * @param pageIndex - Page index
   * @param storyId - Story ID
   * @param generatedFormat - Format that was just generated
   * @param abortSignal - Optional abort signal
   */
  async prefetchAlternateFormat(
    page: Story['pages'][0],
    pageIndex: number,
    storyId: string | undefined,
    generatedFormat: ImageFormat,
    abortSignal?: AbortSignal
  ): Promise<void> {
    // Only prefetch if the other format doesn't exist
    const alternateFormat: ImageFormat = generatedFormat === 'portrait' ? 'square' : 'portrait';
    
    // Check if alternate format already exists
    if (alternateFormat === 'portrait' && page.imageDataPortrait) {
      return; // Already exists
    }
    if (alternateFormat === 'square' && page.imageData) {
      return; // Already exists
    }

    // Check cache for alternate format
    const alternateCacheKey = CacheKeyGenerator.generate({
      index: pageIndex,
      imagePrompt: page.imagePrompt,
      format: alternateFormat,
    });
    
    const promptHash = CacheKeyGenerator.hashPrompt(page.imagePrompt);
    const cachedData = await this.cache.get(
      alternateCacheKey,
      storyId,
      pageIndex,
      alternateFormat,
      promptHash
    );
    
    if (cachedData) {
      return; // Already in cache
    }

    // Validate story ID is available
    if (!storyId) {
      return; // Silently fail for prefetch
    }

    // Generate alternate format in background (low priority)
    try {
      const result = await withTimeout(
        this.generationService.generateImage(
          {
            storyId,
            pageIndex,
            imagePrompt: page.imagePrompt,
            styleModifier: this.styleModifier,
            format: alternateFormat,
            priority: 'low', // Prefetch uses low priority
          },
          {
            abortSignal,
            waitForCompletion: true,
            timeout: this.prefetchTimeout,
          }
        ),
        this.prefetchTimeout,
        abortSignal
      );

      if (result?.imageUrl) {
        // Cache the alternate format in all layers
        await this.cache.set(
          alternateCacheKey,
          result.imageUrl,
          storyId,
          pageIndex,
          alternateFormat,
          promptHash
        );
        
        // Update story object
        if (alternateFormat === 'portrait') {
          page.imageDataPortrait = result.imageUrl;
        } else {
          page.imageData = result.imageUrl;
        }
      }
    } catch (error) {
      // Silently fail - prefetch is optional
      if (isAborted(abortSignal)) {
        return;
      }
      // Prefetch errors are expected and non-critical
    }
  }
}
