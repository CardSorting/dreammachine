/**
 * Server-side Image Generation Service
 * Handles actual image generation using Replicate API
 * Used by the queue processor to generate images
 * Uses unified core services for all shared functionality
 * 
 * @module lib/queues/processors/image/services/imageGenerationService
 */

import { getReplicateClient } from '../../../../../services/imageBufferService/core/ReplicateClientService';
import { getImageGenerationRateLimiter } from '../../../../../services/imageBufferService/core/RateLimiterService';
import {
  buildImagePrompt,
  buildReplicateInput,
  extractImageUrl,
} from '../../../../../services/imageBufferService/core/ImageGenerationCore';
import { urlToBase64 } from '../../../../../services/imageBufferService/core/ImageGenerationUtils';
import { createRateLimitedReplicateCall, isRateLimitError } from '../../../../../services/imageBufferService/ReplicateRateLimitHandler';
import { getImageCacheService } from '../../../../redis/services/ImageCacheService';
import { CacheKeyGenerator } from '../../../../../services/imageBufferService/CacheKeyGenerator';

/**
 * Configuration for image generation
 */
export interface ImageGenerationParams {
  imagePrompt: string;
  styleModifier: string;
  format: 'square' | 'portrait';
}

/**
 * Result of image generation
 */
export interface ImageGenerationResult {
  imageUrl: string;
  imageBase64?: string;
}


/**
 * Server-side image generation service
 * Generates images using Replicate API with rate limiting and Redis caching
 */
export class ImageGenerationService {
  private readonly replicate = getReplicateClient();
  private readonly rateLimiter = getImageGenerationRateLimiter();
  private readonly cacheService = getImageCacheService();

  constructor() {
    // All dependencies are initialized via factory functions
  }

  /**
   * Generate an image based on the provided parameters
   * Uses Redis cache to avoid redundant API calls
   * 
   * @param params - Image generation parameters
   * @param convertToBase64 - Whether to convert URL to base64 (default: false)
   * @param storyId - Optional story ID for caching
   * @param pageIndex - Optional page index for caching
   * @returns Generated image URL or base64 string
   */
  async generateImage(
    params: ImageGenerationParams,
    convertToBase64: boolean = false,
    storyId?: string,
    pageIndex?: number
  ): Promise<string> {
    const { imagePrompt, styleModifier, format } = params;

    // Check Redis cache first if storyId and pageIndex are provided
    if (storyId !== undefined && pageIndex !== undefined) {
      const promptHash = CacheKeyGenerator.hashPrompt(imagePrompt);
      const cachedUrl = await this.cacheService.get(storyId, pageIndex, format, promptHash);
      
      if (cachedUrl) {
        // Cache hit - return cached URL
        if (convertToBase64) {
          return await urlToBase64(cachedUrl);
        }
        return cachedUrl;
      }
    }

    // Build prompt using core utility
    const finalPrompt = buildImagePrompt(imagePrompt, styleModifier);

    // Build Replicate input using core utility
    const replicateInput = buildReplicateInput(finalPrompt, format);

    // Create rate-limited call wrapper
    const rateLimitedCall = createRateLimitedReplicateCall(this.rateLimiter);

    try {
      // Wrap Replicate API call with rate limiting and retry logic
      const output = await rateLimitedCall(
        async () => {
          return await this.replicate.run("prunaai/z-image-turbo", {
            input: replicateInput,
          });
        },
        {
          maxRetries: 3,
          onRetry: (retryCount: number, error: Error) => {
            if (isRateLimitError(error)) {
              console.warn(
                `🔄 Retrying image generation after rate limit (attempt ${retryCount}/3)...`
              );
            }
          }
        }
      );

      // Extract image URL using core utility
      const imageUrl = extractImageUrl(output);

      if (!imageUrl || typeof imageUrl !== 'string') {
        throw new Error("Failed to extract image URL from Replicate output");
      }

      // Cache the result in Redis if storyId and pageIndex are provided
      if (storyId !== undefined && pageIndex !== undefined) {
        const promptHash = CacheKeyGenerator.hashPrompt(imagePrompt);
        await this.cacheService.set(storyId, pageIndex, format, promptHash, imageUrl).catch(() => {
          // Fail gracefully - caching is optional
        });
      }

      // Convert to base64 if requested
      if (convertToBase64) {
        const base64Data = await urlToBase64(imageUrl);
        return base64Data;
      }
      
      // Return URL directly for better performance
      return imageUrl;
    } catch (error) {
      // Recover from rate limit if needed
      this.rateLimiter.recoverFromRateLimit();
      
      if (error instanceof Error) {
        // Preserve rate limit errors for better debugging
        if (isRateLimitError(error)) {
          throw new Error(`Rate limit exceeded: ${error.message}. Please try again in a moment.`);
        }
        throw new Error(`Image generation failed: ${error.message}`);
      }
      throw new Error("No image generated.");
    }
  }

  /**
   * Generate image and return both URL and base64
   * Useful when both formats are needed
   * 
   * @param params - Image generation parameters
   * @param storyId - Optional story ID for caching
   * @param pageIndex - Optional page index for caching
   * @returns Image generation result with both URL and base64
   */
  async generateImageWithBothFormats(
    params: ImageGenerationParams,
    storyId?: string,
    pageIndex?: number
  ): Promise<ImageGenerationResult> {
    const imageUrl = await this.generateImage(params, false, storyId, pageIndex);
    const imageBase64 = await urlToBase64(imageUrl);
    
    return {
      imageUrl,
      imageBase64,
    };
  }
}
