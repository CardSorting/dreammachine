/**
 * Image Generation Service Factory
 * Factory for creating configured services with dependency injection
 * DEPRECATED: Use ImageServiceFactory instead for environment-aware services
 * This factory is kept for backwards compatibility during migration
 * 
 * @module services/imageBufferService/factories/ImageGenerationServiceFactory
 * @deprecated Use ImageServiceFactory.getClientImageService() instead
 */

import { getClientImageService } from './ClientImageServiceFactory';
import type { IClientImageService } from '../interfaces/IClientImageService';

/**
 * Factory for creating image generation services
 * @deprecated Use ImageServiceFactory instead
 */
export class ImageGenerationServiceFactory {
  /**
   * Get or create a singleton instance
   * Returns the new ClientImageService for compatibility
   * 
   * @returns Client image service instance
   * @deprecated Use ImageServiceFactory.getClientImageService() instead
   */
  static getInstance(): IClientImageService {
    return getClientImageService();
  }

  /**
   * Create a new image generation service instance
   * 
   * @returns New client service instance
   * @deprecated Use ImageServiceFactory.getClientImageService() instead
   */
  static create(): IClientImageService {
    return getClientImageService();
  }

  /**
   * Reset the singleton instance (useful for testing)
   * Note: This doesn't actually reset since we use the new factory
   */
  static reset(): void {
    // No-op - new factory handles this
  }
}

/**
 * Get the shared image generation service instance
 * Uses singleton pattern for consistency
 * @deprecated Use getClientImageService() from ImageServiceFactory instead
 */
export function getImageGenerationService(): IClientImageService {
  return ImageGenerationServiceFactory.getInstance();
}

/**
 * Create a new image generation service instance
 * Useful when you need a fresh instance
 * @deprecated Use getClientImageService() from ImageServiceFactory instead
 */
export function createImageGenerationService(): IClientImageService {
  return ImageGenerationServiceFactory.create();
}
