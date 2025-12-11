/**
 * Server-side Image Generation Service
 * Handles actual image generation using Replicate API
 * Used by the queue processor to generate images
 * Uses shared core function to eliminate duplication
 * 
 * @module lib/queues/processors/image/services/imageGenerationService
 */

import { generateImageWithReplicate } from '../../../../../services/imageBufferService/core/ReplicateImageGenerationCore';
import { urlToBase64 } from '../../../../../services/imageBufferService/core/ImageGenerationUtils';
import { getImageCacheService } from '../../../../redis/server';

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
 * Uses shared core function to eliminate duplication
 */
export class ImageGenerationService {
  private readonly cacheService = getImageCacheService();

  constructor() {
    // All dependencies are initialized via factory functions
  }

  /**
   * Generate an image based on the provided parameters
   * Uses Redis cache to avoid redundant API calls
   * Uses shared core function for all Replicate API logic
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
    return generateImageWithReplicate(
      {
        imagePrompt: params.imagePrompt,
        styleModifier: params.styleModifier,
        format: params.format,
        storyId,
        pageIndex,
        convertToBase64,
      },
      {
        cacheService: this.cacheService,
      }
    );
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
