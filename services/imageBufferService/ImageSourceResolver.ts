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
import { generatePageImage, generatePageImagePortrait } from '../geminiService';
import { getStylePromptModifier } from '../../data/styles/registry';

/**
 * Resolves image data from various sources
 * Handles portrait/square format selection, cache lookup, and on-demand generation
 */
export class ImageSourceResolver {
  private readonly styleModifier: string;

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

    // Generate on-demand with timeout and abort signal support
    try {
      // Check abort signal before starting generation
      if (abortSignal?.aborted) {
        return null;
      }

      const generatedData = await this.generateImageWithTimeout(
        page,
        preferredFormat,
        abortSignal,
        5000 // 5 second timeout for Replicate (much faster than previous 20s Gemini)
      );
      
      if (!generatedData) {
        return null;
      }

      // Write to cache
      writeResource(cacheKey, generatedData);
      
      // Update story reference
      if (preferredFormat === 'portrait') {
        page.imageDataPortrait = generatedData;
      } else {
        page.imageData = generatedData;
      }

      return {
        imageData: generatedData,
        format: preferredFormat,
        wasGenerated: true,
        cacheKey,
      };
    } catch (error) {
      // Check if it was an abort or timeout
      if (abortSignal?.aborted) {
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
   * Generates an image on-demand with timeout and abort signal support
   */
  private async generateImageWithTimeout(
    page: Story['pages'][0],
    format: ImageFormat,
    abortSignal?: AbortSignal,
    timeoutMs: number = 20000
  ): Promise<string | null> {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let abortHandler: (() => void) | null = null;

    // Create a promise that rejects on timeout
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error(`Image generation timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      // Clear timeout if aborted
      if (abortSignal) {
        abortHandler = () => {
          if (timeoutId) clearTimeout(timeoutId);
          reject(new Error('Image generation aborted'));
        };
        abortSignal.addEventListener('abort', abortHandler);
      }
    });

    // Create the generation promise
    const generationPromise = (async () => {
      try {
        if (format === 'portrait') {
          return await generatePageImagePortrait(page.imagePrompt, this.styleModifier);
        } else {
          return await generatePageImage(page.imagePrompt, this.styleModifier);
        }
      } catch (error) {
        if (abortSignal?.aborted) {
          throw new Error('Image generation aborted');
        }
        throw error;
      }
    })();

    // Race between generation and timeout
    try {
      const result = await Promise.race([generationPromise, timeoutPromise]);
      // Cleanup on success
      if (timeoutId) clearTimeout(timeoutId);
      if (abortSignal && abortHandler) {
        abortSignal.removeEventListener('abort', abortHandler);
      }
      return result;
    } catch (error) {
      // Cleanup on error
      if (timeoutId) clearTimeout(timeoutId);
      if (abortSignal && abortHandler) {
        abortSignal.removeEventListener('abort', abortHandler);
      }
      console.error(`Image generation failed for page ${page.pageNumber}`, error);
      return null;
    }
  }

  /**
   * Generates an image on-demand (legacy method, use generateImageWithTimeout instead)
   */
  private async generateImage(
    page: Story['pages'][0],
    format: ImageFormat
  ): Promise<string | null> {
    return this.generateImageWithTimeout(page, format, undefined, 5000);
  }
}
