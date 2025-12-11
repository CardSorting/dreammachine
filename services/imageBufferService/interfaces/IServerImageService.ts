/**
 * Server-Side Image Generation Service Interface
 * Defines the contract for server-side direct image generation
 * Used by queue processors and server-side code
 * 
 * @module services/imageBufferService/interfaces/IServerImageService
 */

import type { ImageFormat } from '../types';

/**
 * Parameters for direct image generation (server-side)
 */
export interface ServerImageGenerationParams {
  imagePrompt: string;
  styleModifier: string;
  format: ImageFormat;
}

/**
 * Result of direct image generation
 */
export interface ServerImageGenerationResult {
  imageUrl: string;
  imageBase64?: string;
}

/**
 * Server-side image generation service interface
 * Performs direct generation without queue or API routes
 */
export interface IServerImageService {
  /**
   * Generate an image directly using Replicate API
   * No queue, no API routes - direct server-side operation
   * 
   * @param params - Image generation parameters
   * @param convertToBase64 - Whether to convert URL to base64 (default: false)
   * @param storyId - Optional story ID for caching
   * @param pageIndex - Optional page index for caching
   * @returns Generated image URL or base64 string
   */
  generateImageDirect(
    params: ServerImageGenerationParams,
    convertToBase64?: boolean,
    storyId?: string,
    pageIndex?: number
  ): Promise<string>;

  /**
   * Generate image and return both URL and base64
   * 
   * @param params - Image generation parameters
   * @param storyId - Optional story ID for caching
   * @param pageIndex - Optional page index for caching
   * @returns Image generation result with both URL and base64
   */
  generateImageWithBothFormats(
    params: ServerImageGenerationParams,
    storyId?: string,
    pageIndex?: number
  ): Promise<ServerImageGenerationResult>;
}
