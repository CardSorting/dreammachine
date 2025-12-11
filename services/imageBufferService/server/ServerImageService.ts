/**
 * Server-Side Image Generation Service
 * Implements IServerImageService for direct image generation
 * Used by queue processors and server-side code
 * No API routes - direct Replicate API calls
 * 
 * @module services/imageBufferService/server/ServerImageService
 */

import 'server-only';

import type {
  IServerImageService,
  ServerImageGenerationParams,
  ServerImageGenerationResult,
} from '../interfaces/IServerImageService';
import { getReplicateClient } from '../core/ReplicateClientService';
import { getImageGenerationRateLimiter } from '../core/RateLimiterService';
import {
  buildImagePrompt,
  buildReplicateInput,
  extractImageUrl,
} from '../core/ImageGenerationCore';
import { urlToBase64 } from '../core/ImageGenerationUtils';
import {
  createRateLimitedReplicateCall,
  isRateLimitError,
} from '../ReplicateRateLimitHandler';
import { getImageCacheService } from '../../../lib/redis/server';
import { CacheKeyGenerator } from '../CacheKeyGenerator';

/**
 * Server-side image generation service
 * Performs direct generation without queue or API routes
 */
export class ServerImageService implements IServerImageService {
  private readonly replicate = getReplicateClient();
  private readonly rateLimiter = getImageGenerationRateLimiter();
  private readonly cacheService = getImageCacheService();

  /**
   * Generate an image directly using Replicate API
   */
  async generateImageDirect(
    params: ServerImageGenerationParams,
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
          onRetry: (retryCount: number, error: unknown) => {
            const err = error instanceof Error ? error : new Error(String(error));
            if (isRateLimitError(err)) {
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
   */
  async generateImageWithBothFormats(
    params: ServerImageGenerationParams,
    storyId?: string,
    pageIndex?: number
  ): Promise<ServerImageGenerationResult> {
    const imageUrl = await this.generateImageDirect(params, false, storyId, pageIndex);
    const imageBase64 = await urlToBase64(imageUrl);
    
    return {
      imageUrl,
      imageBase64,
    };
  }
}
