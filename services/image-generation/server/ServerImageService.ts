/**
 * Unified Server-Side Image Generation Service
 * Single implementation for all server-side image generation
 * Used by queue processors and direct server-side calls
 * 
 * @module services/image-generation/server/ServerImageService
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Server image service can only be used on the server');
}

import type {
  IServerImageService,
  ImageGenerationParams,
  ServerImageGenerationOptions,
  ImageGenerationResult,
} from './interfaces';
import { generateImageWithReplicate } from '../../imageBufferService/core/ReplicateImageGenerationCore';
import { urlToBase64 } from '../../imageBufferService/core/ImageGenerationUtils';
import { getImageCacheService } from '../../../lib/redis/server';

/**
 * Unified server-side image generation service
 * Consolidates ImageGenerationService and ServerImageService into single implementation
 * Uses shared core function to eliminate duplication
 */
export class ServerImageService implements IServerImageService {
  private readonly cacheService = getImageCacheService();

  /**
   * Generate an image directly using Replicate API
   * Uses shared core function for all Replicate API logic
   * 
   * @param params - Image generation parameters
   * @param options - Generation options
   * @returns Generated image URL or base64 string
   */
  async generateImage(
    params: ImageGenerationParams,
    options: ServerImageGenerationOptions = {}
  ): Promise<string> {
    const { convertToBase64 = false, storyId, pageIndex } = options;
    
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
   * @param options - Generation options
   * @returns Image generation result with both URL and base64
   */
  async generateImageWithBothFormats(
    params: ImageGenerationParams,
    options: ServerImageGenerationOptions = {}
  ): Promise<ImageGenerationResult> {
    const imageUrl = await this.generateImage(params, { ...options, convertToBase64: false });
    const imageBase64 = await urlToBase64(imageUrl);
    
    return {
      imageUrl,
      imageBase64,
    };
  }
}

/**
 * Create a server image service instance
 * Factory function for creating configured service instances
 * 
 * @returns ServerImageService instance
 */
export function createServerImageService(): ServerImageService {
  return new ServerImageService();
}
