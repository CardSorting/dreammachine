/**
 * Client-safe interface for image cache operations
 * This interface can be safely imported in client code without bundling server-only dependencies
 * 
 * @module lib/redis/interfaces/ICacheService
 */

import type { ImageFormat } from '../../../services/imageBufferService/types';

/**
 * Cache lookup request for getMany operation
 */
export interface CacheLookupRequest {
  storyId: string;
  pageIndex: number;
  format: ImageFormat;
  promptHash: string;
}

/**
 * Client-safe interface for image cache service
 * Implementations can be server-only (Redis) or client-side (API routes)
 * 
 * This interface provides a contract that can be used in shared code
 * without coupling to server-only implementations
 */
export interface ICacheService {
  /**
   * Get cached image URL from cache
   * 
   * @param storyId - Story ID
   * @param pageIndex - Page index
   * @param format - Image format
   * @param promptHash - Hash of the image prompt
   * @returns Cached image URL or null if not found
   */
  get(
    storyId: string,
    pageIndex: number,
    format: ImageFormat,
    promptHash: string
  ): Promise<string | null>;

  /**
   * Set image URL in cache
   * 
   * @param storyId - Story ID
   * @param pageIndex - Page index
   * @param format - Image format
   * @param promptHash - Hash of the image prompt
   * @param imageUrl - Image URL to cache
   * @param ttlSeconds - Optional TTL in seconds
   */
  set(
    storyId: string,
    pageIndex: number,
    format: ImageFormat,
    promptHash: string,
    imageUrl: string,
    ttlSeconds?: number
  ): Promise<void>;

  /**
   * Check if image exists in cache
   * 
   * @param storyId - Story ID
   * @param pageIndex - Page index
   * @param format - Image format
   * @param promptHash - Hash of the image prompt
   * @returns True if image exists in cache
   */
  exists(
    storyId: string,
    pageIndex: number,
    format: ImageFormat,
    promptHash: string
  ): Promise<boolean>;

  /**
   * Invalidate cached images for a story
   * 
   * @param storyId - Story ID
   * @param pageIndex - Optional page index (if provided, only invalidates that page)
   */
  invalidate(storyId: string, pageIndex?: number): Promise<void>;

  /**
   * Get multiple cached images at once
   * 
   * @param requests - Array of cache lookup requests
   * @returns Map of cache keys to image URLs (only includes found items)
   */
  getMany(requests: CacheLookupRequest[]): Promise<Map<string, string>>;
}
