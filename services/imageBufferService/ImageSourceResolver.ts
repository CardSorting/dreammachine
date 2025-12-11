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

/**
 * Resolves image data from various sources
 * Handles portrait/square format selection, cache lookup, and on-demand generation
 */
export class ImageSourceResolver {
  private readonly styleModifier: string;
  private readonly generationService = getImageGenerationService();
  private readonly generationConfig = getImageGenerationConfig();

  constructor(
    private readonly story: Story,
    private readonly config: ImageBufferConfig
  ) {
    this.styleModifier = getStylePromptModifier(story.styleId);
  }

  /**
   * Resolves image data for a specific page index
   * Tries sources in order: page data -> cache -> generation
   * Handles fallback from portrait to square when portrait is preferred but unavailable
   * 
   * @param index - Page index
   * @param abortSignal - Optional abort signal to cancel generation
   * @param disableGeneration - If true, skips image generation and returns null if not found
   * @returns Resolved image source result
   */
  async resolve(
    index: number,
    abortSignal?: AbortSignal,
    disableGeneration: boolean = false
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

    // Try cache for preferred format
    let cacheKey = CacheKeyGenerator.generate({
      index,
      imagePrompt: page.imagePrompt,
      format: preferredFormat,
    });
    
    let cachedData = getCachedResource(cacheKey);
    
    // If portrait preferred but not in cache, try square cache as fallback
    if (!cachedData && preferredFormat === 'portrait') {
      const squareCacheKey = CacheKeyGenerator.generate({
        index,
        imagePrompt: page.imagePrompt,
        format: 'square',
      });
      const squareCachedData = getCachedResource(squareCacheKey);
      if (squareCachedData) {
        return {
          imageData: squareCachedData,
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

    // Check if generation is disabled (legacy option, now generation is enabled by default)
    if (disableGeneration) {
      // Only log once per page to avoid spam, use debug level
      if (index < 5 || index % 10 === 0) {
        console.debug(`[Page ${index}] Image not found in cache/page data, generation disabled`);
      }
      return null;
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

      // Write URL to cache (URLs are smaller and faster than base64)
      writeResource(cacheKey, generatedUrl);
      
      // Store URL in story object
      if (preferredFormat === 'portrait') {
        page.imageDataPortrait = generatedUrl;
      } else {
        page.imageData = generatedUrl;
      }

      // Intelligently generate the other format in parallel (low priority, fire-and-forget)
      // This improves cache hit rate for future requests
      this.prefetchAlternateFormat(page, preferredFormat, abortSignal).catch(() => {
        // Silently fail - this is just a prefetch optimization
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
   * Handles portrait/square format selection and fallback logic
   */
  private getImageDataFromPage(
    page: Story['pages'][0],
    preferredFormat: ImageFormat
  ): { data: string; format: ImageFormat } | null {
    if (preferredFormat === 'portrait') {
      // Prefer portrait, fallback to square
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
   * @param timeoutMs - Timeout in milliseconds
   */
  private async generateImageWithTimeout(
    page: Story['pages'][0],
    format: ImageFormat,
    abortSignal?: AbortSignal,
    timeoutMs: number = 5000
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
      console.error(`Image generation failed for page ${page.pageNumber}`, error);
      return null;
    }
  }
  
  /**
   * Prefetches the alternate format (square/portrait) when one format is generated
   * This improves cache hit rate for future requests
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
    // Use a shorter timeout since this is just a prefetch
    try {
      const alternateUrl = await this.generateImageWithTimeout(
        page,
        alternateFormat,
        abortSignal,
        3000, // Shorter timeout for prefetch
        false // Keep URL
      );

      if (alternateUrl) {
        // Cache the alternate format
        writeResource(alternateCacheKey, alternateUrl);
        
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
