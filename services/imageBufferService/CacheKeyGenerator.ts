/**
 * Generates cache keys for image resources
 * Centralizes cache key generation logic following DRY principles
 * 
 * @module services/imageBufferService/CacheKeyGenerator
 */

import { CacheKeyOptions, ImageFormat } from './types';

/**
 * Generates cache keys for image resources
 * Ensures consistent key format across the application
 */
export class CacheKeyGenerator {
  private static readonly PROMPT_PREFIX_LENGTH = 32;

  /**
   * Generates a cache key for an image
   * 
   * @param options - Cache key generation options
   * @returns Cache key string
   */
  static generate(options: CacheKeyOptions): string {
    const { index, imagePrompt, format } = options;
    const promptPrefix = imagePrompt.substring(0, this.PROMPT_PREFIX_LENGTH);
    
    if (format === 'portrait') {
      return `img-portrait-${index}-${promptPrefix}`;
    }
    
    return `img-${index}-${promptPrefix}`;
  }

  /**
   * Extracts index from a cache key (for debugging/logging)
   * 
   * @param cacheKey - Cache key to parse
   * @returns Page index if parseable, null otherwise
   */
  static extractIndex(cacheKey: string): number | null {
    const match = cacheKey.match(/img(?:-portrait)?-(\d+)-/);
    return match ? parseInt(match[1], 10) : null;
  }
}
