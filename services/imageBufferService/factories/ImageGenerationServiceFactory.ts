/**
 * Image Generation Service Factory
 * Factory for creating configured services with dependency injection
 * Singleton management for shared service instances
 * 
 * @module services/imageBufferService/factories/ImageGenerationServiceFactory
 */

import { ImageGenerationService } from '../core/ImageGenerationService';
import { getImageGenerationConfig, type ImageGenerationConfig } from '../config/ImageGenerationConfig';

/**
 * Factory for creating image generation services
 */
export class ImageGenerationServiceFactory {
  private static instance: ImageGenerationService | null = null;

  /**
   * Create a new image generation service instance
   * 
   * @param config - Optional configuration overrides
   * @returns New service instance
   */
  static create(config?: Partial<ImageGenerationConfig>): ImageGenerationService {
    // For now, we create a new instance each time
    // In the future, we could use the config to determine if we should use a singleton
    return new ImageGenerationService();
  }

  /**
   * Get or create a singleton instance
   * 
   * @param config - Optional configuration overrides
   * @returns Singleton service instance
   */
  static getInstance(config?: Partial<ImageGenerationConfig>): ImageGenerationService {
    if (!ImageGenerationServiceFactory.instance) {
      ImageGenerationServiceFactory.instance = new ImageGenerationService();
    }
    return ImageGenerationServiceFactory.instance;
  }

  /**
   * Reset the singleton instance (useful for testing)
   */
  static reset(): void {
    ImageGenerationServiceFactory.instance = null;
  }

  /**
   * Create a service with custom dependencies (for testing)
   * 
   * @param dependencies - Custom dependencies
   * @returns Service instance
   */
  static createWithDependencies(dependencies: {
    config?: Partial<ImageGenerationConfig>;
  }): ImageGenerationService {
    // For now, we don't have injectable dependencies
    // This is a placeholder for future extensibility
    return new ImageGenerationService();
  }
}

/**
 * Get the shared image generation service instance
 * Uses singleton pattern for consistency
 */
export function getImageGenerationService(): ImageGenerationService {
  return ImageGenerationServiceFactory.getInstance();
}

/**
 * Create a new image generation service instance
 * Useful when you need a fresh instance
 */
export function createImageGenerationService(
  config?: Partial<ImageGenerationConfig>
): ImageGenerationService {
  return ImageGenerationServiceFactory.create(config);
}
