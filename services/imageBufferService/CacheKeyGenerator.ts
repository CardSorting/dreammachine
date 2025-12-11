/**
 * Generates cache keys for image resources
 * Centralizes cache key generation logic following DRY principles
 * Uses efficient hashing for better performance and collision resistance
 * Supports both in-memory and Redis cache keys
 * 
 * @module services/imageBufferService/CacheKeyGenerator
 */

import { CacheKeyOptions, ImageFormat } from './types';

/**
 * Simple hash function for strings (djb2 algorithm)
 * Fast and provides good distribution for cache keys
 */
function hashString(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
  }
  // Convert to positive hex string
  return Math.abs(hash).toString(16);
}

/**
 * Generates cache keys for image resources
 * Ensures consistent key format across the application
 * Uses hashing for efficient key generation
 */
export class CacheKeyGenerator {
  /**
   * Generates a cache key for an image
   * Uses hashing for efficient and collision-resistant keys
   * 
   * @param options - Cache key generation options
   * @returns Cache key string
   */
  static generate(options: CacheKeyOptions): string {
    const { index, imagePrompt, format } = options;
    
    // Create a stable hash from prompt and style
    // This ensures same prompt always generates same key
    const promptHash = hashString(imagePrompt);
    const formatPrefix = format === 'portrait' ? 'p' : 's';
    
    // Compact key format: format-index-hash
    return `${formatPrefix}-${index}-${promptHash}`;
  }

  /**
   * Extracts index from a cache key (for debugging/logging)
   * 
   * @param cacheKey - Cache key to parse
   * @returns Page index if parseable, null otherwise
   */
  static extractIndex(cacheKey: string): number | null {
    // Match format: p-{index}-{hash} or s-{index}-{hash}
    const match = cacheKey.match(/^[ps]-(\d+)-/);
    return match ? parseInt(match[1], 10) : null;
  }
  
  /**
   * Extracts format from a cache key
   * 
   * @param cacheKey - Cache key to parse
   * @returns Image format if parseable, null otherwise
   */
  static extractFormat(cacheKey: string): ImageFormat | null {
    if (cacheKey.startsWith('p-')) return 'portrait';
    if (cacheKey.startsWith('s-')) return 'square';
    return null;
  }

  /**
   * Generates a Redis cache key for an image
   * Format: image:{storyId}:{pageIndex}:{format}:{promptHash}
   * 
   * @param storyId - Story ID
   * @param pageIndex - Page index
   * @param imagePrompt - Image prompt (will be hashed)
   * @param format - Image format
   * @returns Redis cache key
   */
  static generateRedisKey(
    storyId: string,
    pageIndex: number,
    imagePrompt: string,
    format: ImageFormat
  ): string {
    const promptHash = hashString(imagePrompt);
    return `image:${storyId}:${pageIndex}:${format}:${promptHash}`;
  }

  /**
   * Generates prompt hash for consistent key generation
   * 
   * @param imagePrompt - Image prompt
   * @returns Hash string
   */
  static hashPrompt(imagePrompt: string): string {
    return hashString(imagePrompt);
  }
}
