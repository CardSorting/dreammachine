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
import { getGenerationRequestRegistry, GenerationRequestKey } from './GenerationRequestRegistry';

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

      // Generate image and return URL (lazy base64 conversion)
      const generatedUrl = await this.generateImageWithTimeout(
        page,
        preferredFormat,
        abortSignal,
        5000, // 5 second timeout for Replicate (much faster than previous 20s Gemini)
        false // Don't convert to base64 yet - keep URL for performance
      );
      
      if (!generatedUrl) {
        return null;
      }

      // Write URL to cache (URLs are smaller and faster than base64)
      writeResource(cacheKey, generatedUrl);
      
      // For story persistence, we need base64. Convert lazily only when updating story object.
      // This is done on-demand when the story is saved, not during generation.
      // For now, store URL in story object - conversion happens during save if needed.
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
   * @param convertToBase64 - If true, converts URL to base64. If false, returns URL (default: false for performance)
   */
  private async generateImageWithTimeout(
    page: Story['pages'][0],
    format: ImageFormat,
    abortSignal?: AbortSignal,
    timeoutMs: number = 20000,
    convertToBase64: boolean = false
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

    // Use registry for request deduplication
    const registry = getGenerationRequestRegistry();
    const requestKey: GenerationRequestKey = {
      imagePrompt: page.imagePrompt,
      format: format,
      styleModifier: this.styleModifier,
    };

    // Create the generation promise with deduplication
    const generationPromise = registry.getOrCreate(requestKey, async () => {
      try {
        if (format === 'portrait') {
          return await generatePageImagePortrait(page.imagePrompt, this.styleModifier, convertToBase64);
        } else {
          return await generatePageImage(page.imagePrompt, this.styleModifier, '1:1', convertToBase64);
        }
      } catch (error) {
        if (abortSignal?.aborted) {
          throw new Error('Image generation aborted');
        }
        throw error;
      }
    });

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
    return this.generateImageWithTimeout(page, format, undefined, 5000, false);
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
    
    // Convert URL to base64
    const { urlToBase64 } = await import('../geminiService');
    // We need to access the private urlToBase64 function, so we'll import it differently
    // Actually, let's create a utility function for this
    const response = await fetch(imageData);
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.statusText}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    
    // Handle both browser and Node.js environments
    if (typeof Buffer !== 'undefined') {
      // Node.js environment
      const buffer = Buffer.from(arrayBuffer);
      return buffer.toString('base64');
    } else {
      // Browser environment - convert ArrayBuffer to base64
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      return btoa(binary);
    }
  }
}
