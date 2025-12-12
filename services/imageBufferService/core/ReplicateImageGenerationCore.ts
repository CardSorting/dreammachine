/**
 * Replicate Image Generation Core
 * Shared core function for generating images via Replicate API
 * Consolidates duplicate logic from ServerImageService and ImageGenerationService
 * 
 * @module services/imageBufferService/core/ReplicateImageGenerationCore
 */

import type { ImageFormat } from '../types';
import type { ICacheService } from '../../../lib/redis/interfaces/ICacheService';
import { getReplicateClient } from './ReplicateClientService';
import { getImageGenerationRateLimiter } from './RateLimiterService';
import {
  buildImagePrompt,
  buildReplicateInput,
  extractImageUrl,
} from './ImageGenerationCore';
import { urlToBase64 } from './ImageGenerationUtils';
import {
  createRateLimitedReplicateCall,
  isRateLimitError,
} from '../ReplicateRateLimitHandler';
import { CacheKeyGenerator } from '../CacheKeyGenerator';
import type { RateLimiter } from '../RateLimiter';

/**
 * Parameters for Replicate image generation
 */
export interface ReplicateGenerationParams {
  imagePrompt: string;
  styleModifier: string;
  format: ImageFormat;
  storyId?: string;
  pageIndex?: number;
  convertToBase64?: boolean;
}

/**
 * Dependencies for Replicate image generation
 * Allows dependency injection for testing and flexibility
 */
export interface ReplicateGenerationDependencies {
  replicate?: ReturnType<typeof getReplicateClient>;
  rateLimiter?: RateLimiter;
  cacheService?: ICacheService;
}

/**
 * Generate an image using Replicate API
 * 
 * This is the core shared function that handles:
 * - Cache checking
 * - Prompt building
 * - Replicate API calls with rate limiting
 * - URL extraction
 * - Result caching
 * - Base64 conversion
 * - Error handling
 * 
 * Used by both ServerImageService and ImageGenerationService to eliminate duplication.
 * 
 * @param params - Generation parameters
 * @param deps - Optional dependencies (for testing or custom instances)
 * @returns Generated image URL or base64 string
 */
export async function generateImageWithReplicate(
  params: ReplicateGenerationParams,
  deps?: ReplicateGenerationDependencies
): Promise<string> {
  const { imagePrompt, styleModifier, format, storyId, pageIndex, convertToBase64 = false } = params;

  // Get dependencies (use provided or default)
  const replicate = deps?.replicate ?? getReplicateClient();
  const rateLimiter = deps?.rateLimiter ?? getImageGenerationRateLimiter();
  const cacheService = deps?.cacheService;

  // Check Redis cache first if storyId and pageIndex are provided
  if (cacheService && storyId !== undefined && pageIndex !== undefined) {
    const promptHash = CacheKeyGenerator.hashPrompt(imagePrompt);
    const cachedUrl = await cacheService.get(storyId, pageIndex, format, promptHash);
    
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
  const rateLimitedCall = createRateLimitedReplicateCall(rateLimiter);

  try {
    console.log(`[Replicate] Starting image generation for prompt: "${imagePrompt.substring(0, 50)}..."`);
    console.log(`[Replicate] Format: ${format}, StoryId: ${storyId}, PageIndex: ${pageIndex}`);
    
    // Wrap Replicate API call with rate limiting and retry logic
    const output = await rateLimitedCall(
      async () => {
        console.log(`[Replicate] Calling Replicate API with model: prunaai/z-image-turbo`);
        try {
          const result = await replicate.run("prunaai/z-image-turbo", {
            input: replicateInput,
          });
          console.log(`[Replicate] API call successful, output type: ${typeof result}`);
          return result;
        } catch (apiError) {
          console.error(`[Replicate] API call failed:`, apiError);
          throw apiError;
        }
      },
      {
        maxRetries: 3,
        onRetry: (retryCount: number, error: unknown) => {
          const err = error instanceof Error ? error : new Error(String(error));
          console.warn(
            `[Replicate] Retrying image generation (attempt ${retryCount}/3)...`,
            err.message
          );
          if (isRateLimitError(err)) {
            console.warn(`[Replicate] Rate limit error detected`);
          }
        }
      }
    );

    console.log(`[Replicate] Extracting image URL from output...`);
    console.log(`[Replicate] Output type: ${typeof output}, isArray: ${Array.isArray(output)}`);
    
    // Try to inspect output structure safely
    if (output && typeof output === 'object') {
      try {
        const keys = Object.keys(output);
        console.log(`[Replicate] Output keys: ${keys.join(', ')}`);
        if ('url' in output) {
          console.log(`[Replicate] Output has 'url' property, type: ${typeof (output as { url?: unknown }).url}`);
        }
      } catch (e) {
        console.warn(`[Replicate] Could not inspect output structure:`, e);
      }
    }
    
    // Extract image URL using core utility
    const imageUrl = extractImageUrl(output);

    if (!imageUrl || typeof imageUrl !== 'string') {
      // Try to stringify output for debugging, but handle errors
      let outputStr = 'Unable to stringify output';
      try {
        outputStr = JSON.stringify(output, null, 2);
      } catch (e) {
        outputStr = `[Non-serializable object: ${String(output)}]`;
      }
      console.error(`[Replicate] Failed to extract image URL. Output:`, outputStr);
      throw new Error("Failed to extract image URL from Replicate output");
    }
    
    console.log(`[Replicate] Image generated successfully: ${imageUrl.substring(0, 50)}...`);

    // Cache the result in Redis if storyId and pageIndex are provided
    if (cacheService && storyId !== undefined && pageIndex !== undefined) {
      const promptHash = CacheKeyGenerator.hashPrompt(imagePrompt);
      await cacheService.set(storyId, pageIndex, format, promptHash, imageUrl).catch(() => {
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
    rateLimiter.recoverFromRateLimit();
    
    console.error(`[Replicate] Image generation error:`, error);
    
    if (error instanceof Error) {
      // Preserve rate limit errors for better debugging
      if (isRateLimitError(error)) {
        console.error(`[Replicate] Rate limit error: ${error.message}`);
        throw new Error(`Rate limit exceeded: ${error.message}. Please try again in a moment.`);
      }
      console.error(`[Replicate] Generation failed: ${error.message}`);
      console.error(`[Replicate] Error stack:`, error.stack);
      throw new Error(`Image generation failed: ${error.message}`);
    }
    console.error(`[Replicate] Unknown error type:`, typeof error, error);
    throw new Error("No image generated.");
  }
}
