/**
 * Server-Side Image Generation Service Interfaces
 * Unified interfaces for server-side image generation
 * 
 * @module services/image-generation/server/interfaces
 */

import type { ImageFormat } from '../../imageBufferService/types';

/**
 * Parameters for server-side image generation
 */
export interface ImageGenerationParams {
  imagePrompt: string;
  styleModifier: string;
  format: ImageFormat;
}

/**
 * Options for server-side image generation
 */
export interface ServerImageGenerationOptions {
  /**
   * Whether to convert URL to base64 (default: false)
   */
  convertToBase64?: boolean;
  
  /**
   * Optional story ID for caching
   */
  storyId?: string;
  
  /**
   * Optional page index for caching
   */
  pageIndex?: number;
}

/**
 * Result of image generation
 */
export interface ImageGenerationResult {
  imageUrl: string;
  imageBase64?: string;
}

/**
 * Server-side image generation service interface
 * Unified interface for all server-side image generation operations
 */
export interface IServerImageService {
  /**
   * Generate an image directly using Replicate API
   * No queue, no API routes - direct server-side operation
   * 
   * @param params - Image generation parameters
   * @param options - Generation options
   * @returns Generated image URL or base64 string
   */
  generateImage(
    params: ImageGenerationParams,
    options?: ServerImageGenerationOptions
  ): Promise<string>;
  
  /**
   * Generate image and return both URL and base64
   * 
   * @param params - Image generation parameters
   * @param options - Generation options
   * @returns Image generation result with both URL and base64
   */
  generateImageWithBothFormats(
    params: ImageGenerationParams,
    options?: ServerImageGenerationOptions
  ): Promise<ImageGenerationResult>;
}
