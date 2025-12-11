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
import { generateImageWithReplicate } from '../core/ReplicateImageGenerationCore';
import { urlToBase64 } from '../core/ImageGenerationUtils';
import { getImageCacheService } from '../../../lib/redis/server';

/**
 * Server-side image generation service
 * Performs direct generation without queue or API routes
 * Uses shared core function to eliminate duplication
 */
export class ServerImageService implements IServerImageService {
  private readonly cacheService = getImageCacheService();

  /**
   * Generate an image directly using Replicate API
   * Uses shared core function for all Replicate API logic
   */
  async generateImageDirect(
    params: ServerImageGenerationParams,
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
