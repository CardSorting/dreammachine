/**
 * Gemini Service Factory
 * Factory for creating Gemini service instances
 * 
 * @module services/gemini/factories/GeminiServiceFactory
 */

import { GeminiService, type GeminiServiceOptions } from '../core/GeminiService';
import type { IGeminiService } from '../interfaces';

/**
 * Factory for creating Gemini service instances
 * Always creates new instances - no singleton pattern
 */
export class GeminiServiceFactory {
  /**
   * Create a new service instance
   * 
   * @param options - Service options
   * @returns New service instance
   */
  static create(options?: GeminiServiceOptions): IGeminiService {
    return new GeminiService(options);
  }
}
