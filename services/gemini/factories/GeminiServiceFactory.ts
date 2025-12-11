/**
 * Gemini Service Factory
 * Factory for creating Gemini service instances
 * Supports both client and server environments
 * 
 * @module services/gemini/factories/GeminiServiceFactory
 */

import { GeminiService, type GeminiServiceOptions } from '../core/GeminiService';
import type { IGeminiService } from '../interfaces';

/**
 * Factory for creating Gemini service instances
 * Uses singleton pattern for consistency
 */
export class GeminiServiceFactory {
  private static instance: IGeminiService | null = null;

  /**
   * Get or create service instance (singleton)
   * 
   * @param options - Service options
   * @returns Service instance
   */
  static getService(options?: GeminiServiceOptions): IGeminiService {
    if (!GeminiServiceFactory.instance) {
      GeminiServiceFactory.instance = new GeminiService(options);
    }
    return GeminiServiceFactory.instance;
  }

  /**
   * Create a new service instance
   * Useful when you need a fresh instance with custom options
   * 
   * @param options - Service options
   * @returns New service instance
   */
  static create(options?: GeminiServiceOptions): IGeminiService {
    return new GeminiService(options);
  }

  /**
   * Reset singleton instance (useful for testing)
   */
  static reset(): void {
    GeminiServiceFactory.instance = null;
  }
}

/**
 * Get the shared service instance
 * Convenience function
 */
export function getMusicVideoService(
  options?: GeminiServiceOptions
): IGeminiService {
  return GeminiServiceFactory.getService(options);
}

/**
 * Create a new service instance
 * Convenience function
 */
export function createMusicVideoService(
  options?: GeminiServiceOptions
): IGeminiService {
  return GeminiServiceFactory.create(options);
}
