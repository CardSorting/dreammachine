/**
 * Unified Image Cache Interface
 * Defines the contract for image caching operations
 * Implementations can be client-side (API-based) or server-side (direct Redis)
 * 
 * @module services/imageBufferService/interfaces/IUnifiedImageCache
 */

import type { ImageFormat } from '../types';

/**
 * Unified image cache interface
 * Abstracts cache operations for both client and server implementations
 */
export interface IUnifiedImageCache {
  /**
   * Get cached image data
   * 
   * @param cacheKey - Cache key for the image
   * @param storyId - Optional story ID (for Redis cache)
   * @param pageIndex - Optional page index (for Redis cache)
   * @param format - Optional image format (for Redis cache)
   * @param promptHash - Optional prompt hash (for Redis cache)
   * @returns Cached image URL/data or null if not found
   */
  get(
    cacheKey: string,
    storyId?: string,
    pageIndex?: number,
    format?: ImageFormat,
    promptHash?: string
  ): Promise<string | null>;

  /**
   * Set cached image data
   * 
   * @param cacheKey - Cache key for the image
   * @param value - Image URL/data to cache
   * @param storyId - Optional story ID (for Redis cache)
   * @param pageIndex - Optional page index (for Redis cache)
   * @param format - Optional image format (for Redis cache)
   * @param promptHash - Optional prompt hash (for Redis cache)
   * @returns Promise that resolves when caching is complete
   */
  set(
    cacheKey: string,
    value: string,
    storyId?: string,
    pageIndex?: number,
    format?: ImageFormat,
    promptHash?: string
  ): Promise<void>;

  /**
   * Check if image exists in cache
   * 
   * @param cacheKey - Cache key for the image
   * @param storyId - Optional story ID (for Redis cache)
   * @param pageIndex - Optional page index (for Redis cache)
   * @param format - Optional image format (for Redis cache)
   * @param promptHash - Optional prompt hash (for Redis cache)
   * @returns True if image exists in cache
   */
  exists(
    cacheKey: string,
    storyId?: string,
    pageIndex?: number,
    format?: ImageFormat,
    promptHash?: string
  ): Promise<boolean>;
}
