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
import { loggers } from '../../shared/logging';
import { getReplicateCircuitBreaker, CircuitState } from '../../shared/resilience';

const logger = loggers.replicate;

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

  // Check circuit breaker first - fast fail if service is down
  const circuitBreaker = getReplicateCircuitBreaker();
  if (!circuitBreaker.canExecute()) {
    const state = circuitBreaker.getState();
    logger.error('Circuit breaker OPEN - Replicate service unavailable', 
      new Error('Circuit breaker is open'), 
      { storyId, pageIndex, format, circuitState: state }
    );
    throw new Error('Image generation service temporarily unavailable. Please try again later.');
  }

  // Build prompt using core utility
  const finalPrompt = buildImagePrompt(imagePrompt, styleModifier);

  // Build Replicate input using core utility
  const replicateInput = buildReplicateInput(finalPrompt, format);

  // Create rate-limited call wrapper
  const rateLimitedCall = createRateLimitedReplicateCall(rateLimiter);

  const context = { storyId, pageIndex, format };
  const startTime = Date.now();

  try {
    logger.info('Starting image generation', context);
    
    // Wrap Replicate API call with rate limiting, retry logic, and circuit breaker
    const output = await rateLimitedCall(
      async () => {
        logger.debug('Calling Replicate API', { ...context, model: 'prunaai/z-image-turbo' });
        try {
          const result = await replicate.run("prunaai/z-image-turbo", {
            input: replicateInput,
          });
          logger.debug('API call successful', context);
          
          // Record success with circuit breaker
          circuitBreaker.recordSuccess();
          
          return result;
        } catch (apiError) {
          logger.error('API call failed', apiError, context);
          
          // Record failure with circuit breaker
          circuitBreaker.recordFailure();
          
          throw apiError;
        }
      },
      {
        maxRetries: 3,
        onRetry: (retryCount: number, error: unknown) => {
          logger.warn(`Retrying image generation (attempt ${retryCount}/3)`, {
            ...context,
            isRateLimit: error instanceof Error && isRateLimitError(error),
          });
        }
      }
    );

    logger.debug('Extracting image URL from output', context);
    
    // Extract image URL using core utility
    const imageUrl = extractImageUrl(output);

    if (!imageUrl || typeof imageUrl !== 'string') {
      logger.error('Failed to extract image URL from output', new Error('No valid URL in response'), context);
      throw new Error("Failed to extract image URL from Replicate output");
    }
    
    logger.info('Image generated successfully', context);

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
    
    // Record failure if not already recorded
    const duration = Date.now() - startTime;
    logger.error('Image generation error', error, { ...context, durationMs: duration });
    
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
