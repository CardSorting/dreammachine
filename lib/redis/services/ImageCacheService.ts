/**
 * Redis Image Cache Service
 * Provides persistent caching for generated images using Redis
 * Enables cross-session and cross-instance image sharing
 * 
 * @module lib/redis/services/ImageCacheService
 * @server-only This file should NEVER be imported in client-side code
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Image cache service can only be used on the server');
}

import { getRedisConnection } from '../connection';
import type { ImageFormat } from '../../../services/imageBufferService/types';
import type { ICacheService, CacheLookupRequest } from '../interfaces/ICacheService';

/**
 * Redis key prefix for image cache
 */
const IMAGE_CACHE_PREFIX = 'image';

/**
 * Default TTL for cached images (7 days in seconds)
 * Can be overridden via ImageGenerationConfig
 */
const DEFAULT_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Generate Redis cache key for an image
 * Format: image:{storyId}:{pageIndex}:{format}:{promptHash}
 * 
 * @param storyId - Story ID
 * @param pageIndex - Page index
 * @param format - Image format
 * @param promptHash - Hash of the image prompt
 * @returns Redis cache key
 */
function generateCacheKey(
  storyId: string,
  pageIndex: number,
  format: ImageFormat,
  promptHash: string
): string {
  return `${IMAGE_CACHE_PREFIX}:${storyId}:${pageIndex}:${format}:${promptHash}`;
}

/**
 * Generate pattern for invalidating all images for a story
 * 
 * @param storyId - Story ID
 * @param pageIndex - Optional page index (if provided, only invalidates that page)
 * @returns Redis key pattern
 */
function generateInvalidationPattern(storyId: string, pageIndex?: number): string {
  if (pageIndex !== undefined) {
    return `${IMAGE_CACHE_PREFIX}:${storyId}:${pageIndex}:*`;
  }
  return `${IMAGE_CACHE_PREFIX}:${storyId}:*`;
}

/**
 * Redis Image Cache Service
 * Handles persistent caching of generated images
 * Implements ICacheService interface for client-safe type usage
 */
export class ImageCacheService implements ICacheService {
  /**
   * Get cached image URL from Redis
   * 
   * @param storyId - Story ID
   * @param pageIndex - Page index
   * @param format - Image format
   * @param promptHash - Hash of the image prompt
   * @returns Cached image URL or null if not found
   */
  async get(
    storyId: string,
    pageIndex: number,
    format: ImageFormat,
    promptHash: string
  ): Promise<string | null> {
    try {
      const redis = getRedisConnection();
      const key = generateCacheKey(storyId, pageIndex, format, promptHash);
      const cachedUrl = await redis.get(key);
      return cachedUrl;
    } catch (error) {
      console.error('Failed to get image from Redis cache:', error);
      // Fail gracefully - return null so generation can proceed
      return null;
    }
  }

  /**
   * Set image URL in Redis cache
   * 
   * @param storyId - Story ID
   * @param pageIndex - Page index
   * @param format - Image format
   * @param promptHash - Hash of the image prompt
   * @param imageUrl - Image URL to cache
   * @param ttlSeconds - Optional TTL in seconds (defaults to 7 days)
   */
  async set(
    storyId: string,
    pageIndex: number,
    format: ImageFormat,
    promptHash: string,
    imageUrl: string,
    ttlSeconds: number = DEFAULT_TTL_SECONDS
  ): Promise<void> {
    try {
      const redis = getRedisConnection();
      const key = generateCacheKey(storyId, pageIndex, format, promptHash);
      await redis.setex(key, ttlSeconds, imageUrl);
    } catch (error) {
      console.error('Failed to set image in Redis cache:', error);
      // Fail gracefully - don't throw, caching is optional
    }
  }

  /**
   * Check if image exists in Redis cache
   * Optimized: Uses GET instead of EXISTS to avoid redundant command
   * (If caller needs the value, they can use get() directly)
   * 
   * @param storyId - Story ID
   * @param pageIndex - Page index
   * @param format - Image format
   * @param promptHash - Hash of the image prompt
   * @returns True if image exists in cache
   */
  async exists(
    storyId: string,
    pageIndex: number,
    format: ImageFormat,
    promptHash: string
  ): Promise<boolean> {
    try {
      const redis = getRedisConnection();
      const key = generateCacheKey(storyId, pageIndex, format, promptHash);
      // Use GET instead of EXISTS - if value exists, key exists
      // This is more efficient as GET is commonly used after EXISTS anyway
      const value = await redis.get(key);
      return value !== null;
    } catch (error) {
      console.error('Failed to check image existence in Redis cache:', error);
      return false;
    }
  }

  /**
   * Invalidate cached images for a story
   * 
   * @param storyId - Story ID
   * @param pageIndex - Optional page index (if provided, only invalidates that page)
   */
  async invalidate(storyId: string, pageIndex?: number): Promise<void> {
    try {
      const redis = getRedisConnection();
      const pattern = generateInvalidationPattern(storyId, pageIndex);
      
      // Use SCAN to find all matching keys (more efficient than KEYS for large datasets)
      const stream = redis.scanStream({
        match: pattern,
        count: 100,
      });

      const keysToDelete: string[] = [];
      
      stream.on('data', (keys: string[]) => {
        keysToDelete.push(...keys);
      });

      await new Promise<void>((resolve, reject) => {
        stream.on('end', resolve);
        stream.on('error', reject);
      });

      if (keysToDelete.length > 0) {
        await redis.del(...keysToDelete);
      }
    } catch (error) {
      console.error('Failed to invalidate images in Redis cache:', error);
      // Fail gracefully - don't throw
    }
  }

  /**
   * Get multiple cached images at once
   * 
   * @param requests - Array of cache lookup requests
   * @returns Map of cache keys to image URLs (only includes found items)
   */
  async getMany(requests: CacheLookupRequest[]): Promise<Map<string, string>> {
    const results = new Map<string, string>();
    
    if (requests.length === 0) {
      return results;
    }

    try {
      const redis = getRedisConnection();
      const keys = requests.map(req =>
        generateCacheKey(req.storyId, req.pageIndex, req.format, req.promptHash)
      );
      
      const values = await redis.mget(...keys);
      
      for (let i = 0; i < keys.length; i++) {
        if (values[i]) {
          results.set(keys[i], values[i] as string);
        }
      }
    } catch (error) {
      console.error('Failed to get multiple images from Redis cache:', error);
      // Fail gracefully - return partial results
    }

    return results;
  }
}

// Singleton instance
let imageCacheServiceInstance: ImageCacheService | null = null;

/**
 * Get the shared image cache service instance
 * 
 * @returns Image cache service instance
 */
export function getImageCacheService(): ImageCacheService {
  if (!imageCacheServiceInstance) {
    imageCacheServiceInstance = new ImageCacheService();
  }
  return imageCacheServiceInstance;
}

/**
 * Reset the image cache service (for testing)
 */
export function resetImageCacheService(): void {
  imageCacheServiceInstance = null;
}
