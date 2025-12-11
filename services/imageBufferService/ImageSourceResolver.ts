/**
 * Resolves image data from various sources (page data, cache, or generation)
 * Implements strategy pattern for image source resolution
 * 
 * @module services/imageBufferService/ImageSourceResolver
 */

import { Story } from '../../types';
import { ImageSourceResult, ImageFormat, ImageBufferConfig } from './types';
import { CacheKeyGenerator } from './CacheKeyGenerator';
import { getCachedResource, writeResource } from '../../utils/resourceCache';
import { getStylePromptModifier } from '../../data/styles/registry';
import { getImageGenerationService } from './factories/ImageGenerationServiceFactory';
import { isAborted, withTimeout } from './core/ImageGenerationUtils';
import { getImageGenerationConfig } from './config/ImageGenerationConfig';
import { getImageCacheService } from '../../lib/redis/services/ImageCacheService';

/**
 * Resolves image data from various sources
 * Handles portrait/square format selection, cache lookup, and on-demand generation
 */
export class ImageSourceResolver {
  private readonly styleModifier: string;
  private readonly generationService = getImageGenerationService();
  private readonly generationConfig = getImageGenerationConfig();
  private readonly redisCache = typeof window === 'undefined' ? getImageCacheService() : null;

  constructor(
    private readonly story: Story,
    private readonly config: ImageBufferConfig
  ) {
    this.styleModifier = getStylePromptModifier(story.styleId);
  }

  /**
   * Resolves image data for a specific page index
   * Tries sources in order: page data -> cache -> queue-based generation
   * Automatically falls back from portrait to square when portrait is preferred but unavailable
   * 
   * @param index - Page index
   * @param abortSignal - Optional abort signal to cancel generation
   * @returns Resolved image source result
   */
  async resolve(
    index: number,
    abortSignal?: AbortSignal
  ): Promise<ImageSourceResult | null> {
    if (index < 0 || index >= this.story.pages.length) {
      return null;
    }

    const page = this.story.pages[index];
    const preferredFormat: ImageFormat = this.config.usePortrait ? 'portrait' : 'square';
    
    // Try to get image data from page (handles fallback automatically)
    const pageImageData = this.getImageDataFromPage(page, preferredFormat);
    if (pageImageData) {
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

    // Try cache for preferred format (multi-layer: Redis -> resource cache)
    let cacheKey = CacheKeyGenerator.generate({
      index,
      imagePrompt: page.imagePrompt,
      format: preferredFormat,
    });
    
    // Check Redis cache first (server-side only)
    let cachedData: string | null | undefined = null;
    if (this.redisCache && this.story.id) {
      const promptHash = CacheKeyGenerator.hashPrompt(page.imagePrompt);
      cachedData = await this.redisCache.get(this.story.id, index, preferredFormat, promptHash);
      
      // If found in Redis, also write to resource cache for faster subsequent access
      if (cachedData) {
        writeResource(cacheKey, cachedData);
      }
    }
    
    // If not in Redis, check resource cache
    if (!cachedData) {
      cachedData = getCachedResource(cacheKey);
    }
    
    // If portrait preferred but not in cache, automatically try square cache
    if (!cachedData && preferredFormat === 'portrait') {
      const squareCacheKey = CacheKeyGenerator.generate({
        index,
        imagePrompt: page.imagePrompt,
        format: 'square',
      });
      
      // Check Redis for square format
      if (this.redisCache && this.story.id) {
        const promptHash = CacheKeyGenerator.hashPrompt(page.imagePrompt);
        cachedData = await this.redisCache.get(this.story.id, index, 'square', promptHash);
        if (cachedData) {
          writeResource(squareCacheKey, cachedData);
        }
      }
      
      // If not in Redis, check resource cache
      if (!cachedData) {
        cachedData = getCachedResource(squareCacheKey);
      }
      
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

    // Generate on-demand using queue-based generation
    try {
      // Check abort signal before starting generation
      if (isAborted(abortSignal)) {
        return null;
      }

      // Validate story ID is available (required for queue-based generation)
      if (!this.story.id) {
        console.warn(`Cannot generate image for page ${index}: story ID is required for queue-based generation`);
        return null;
      }

      // Generate image using queue-based service
      const result = await withTimeout(
        this.generationService.generateImageSync(
          {
            storyId: this.story.id,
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

      // Write URL to all cache layers (Redis -> resource cache)
      writeResource(cacheKey, generatedUrl);
      
      // Also write to Redis cache if available (server-side)
      if (this.redisCache && this.story.id) {
        const promptHash = CacheKeyGenerator.hashPrompt(page.imagePrompt);
        await this.redisCache.set(
          this.story.id,
          index,
          preferredFormat,
          promptHash,
          generatedUrl
        ).catch(() => {
          // Fail gracefully - Redis caching is optional
        });
      }
      
      // Store URL in story object
      if (preferredFormat === 'portrait') {
        page.imageDataPortrait = generatedUrl;
      } else {
        page.imageData = generatedUrl;
      }

      // Generate the other format in parallel (low priority, fire-and-forget)
      // Improves cache hit rate for future requests
      this.prefetchAlternateFormat(page, preferredFormat, abortSignal).catch(() => {
        // Silently fail - prefetch is optional
      });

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

  /**
   * Gets image data from page object
   * Handles portrait/square format selection with automatic fallback
   */
  private getImageDataFromPage(
    page: Story['pages'][0],
    preferredFormat: ImageFormat
  ): { data: string; format: ImageFormat } | null {
    if (preferredFormat === 'portrait') {
      // Prefer portrait, automatically fallback to square if unavailable
      if (page.imageDataPortrait) {
        return { data: page.imageDataPortrait, format: 'portrait' };
      }
      if (page.imageData) {
        return { data: page.imageData, format: 'square' };
      }
    } else {
      // Use square format
      if (page.imageData) {
        return { data: page.imageData, format: 'square' };
      }
    }

    return null;
  }

  /**
   * Generates an image on-demand using queue-based generation
   * Used for prefetching alternate formats
   * 
   * @param page - Story page
   * @param format - Image format to generate
   * @param abortSignal - Optional abort signal
   * @param timeoutMs - Timeout in milliseconds
   * @returns Generated image URL or null
   */
  private async generateImageWithTimeout(
    page: Story['pages'][0],
    format: ImageFormat,
    abortSignal?: AbortSignal,
    timeoutMs: number = 30000
  ): Promise<string | null> {
    const pageIndex = this.story.pages.indexOf(page);
    
    // Validate story ID is available
    if (!this.story.id) {
      return null; // Silently fail for prefetch
    }
    
    try {
      const result = await withTimeout(
        this.generationService.generateImageSync(
          {
            storyId: this.story.id,
            pageIndex,
            imagePrompt: page.imagePrompt,
            styleModifier: this.styleModifier,
            format,
            priority: 'low', // Prefetch uses low priority
          },
          {
            abortSignal,
            waitForCompletion: true,
            timeout: timeoutMs,
          }
        ),
        timeoutMs,
        abortSignal
      );

      return result?.imageUrl || null;
    } catch (error) {
      if (isAborted(abortSignal)) {
        return null;
      }
      // Silently fail for prefetch - errors are expected and non-critical
      return null;
    }
  }
  
  /**
   * Prefetches the alternate format (square/portrait) when one format is generated
   * Improves cache hit rate for future requests
   */
  private async prefetchAlternateFormat(
    page: Story['pages'][0],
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
      index: this.story.pages.indexOf(page),
      imagePrompt: page.imagePrompt,
      format: alternateFormat,
    });
    
    if (getCachedResource(alternateCacheKey)) {
      return; // Already in cache
    }

    // Generate alternate format in background (low priority)
    try {
      const alternateUrl = await this.generateImageWithTimeout(
        page,
        alternateFormat,
        abortSignal,
        30000 // 30 second timeout for prefetch
      );

      if (alternateUrl) {
        // Cache the alternate format in all layers
        writeResource(alternateCacheKey, alternateUrl);
        
        // Also write to Redis cache if available (server-side)
        if (this.redisCache && this.story.id) {
          const promptHash = CacheKeyGenerator.hashPrompt(page.imagePrompt);
          await this.redisCache.set(
            this.story.id,
            this.story.pages.indexOf(page),
            alternateFormat,
            promptHash,
            alternateUrl
          ).catch(() => {
            // Fail gracefully - Redis caching is optional
          });
        }
        
        // Update story object
        if (alternateFormat === 'portrait') {
          page.imageDataPortrait = alternateUrl;
        } else {
          page.imageData = alternateUrl;
        }
      }
    } catch (error) {
      // Silently fail - prefetch is optional
      if (this.config.isTestMode) {
        console.debug(`Prefetch of ${alternateFormat} format failed for page ${page.pageNumber}`);
      }
    }
  }

  /**
   * Converts a cached URL to base64 if needed for story persistence
   * This is called when saving the story to ensure base64 format for storage
   */
  async convertUrlToBase64IfNeeded(imageData: string): Promise<string> {
    // If already base64, return as-is
    if (!imageData.startsWith('http://') && !imageData.startsWith('https://')) {
      return imageData;
    }
    
    // Use utility function for URL to base64 conversion
    const { urlToBase64 } = await import('./core/ImageGenerationUtils');
    return await urlToBase64(imageData);
  }
}
