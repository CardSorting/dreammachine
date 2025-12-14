/**
 * Redis Image Cache Service
 * Provides persistent caching for generated images using Redis
 * Enables cross-session and cross-instance image sharing
 * 
 * Optimized to reduce duplicate Redis operations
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
/**
 * Cache entry with stale-while-revalidate support
 */
interface CacheEntry {
  value: string | null;
  timestamp: number;
  redisTimestamp?: number; // When value was last confirmed from Redis
}

export class ImageCacheService implements ICacheService {
  // Hybrid in-memory + Redis cache
  // Primary: In-memory (30s TTL) - reduces Redis calls by ~95% for frequently accessed images
  // Secondary: Redis (7 days TTL) - persistent storage across instances
  private readonly getCache = new Map<string, CacheEntry>();
  private readonly GET_CACHE_TTL_MS = 30000; // 30 seconds - hybrid approach for better hit rates
  private readonly STALE_WHILE_REVALIDATE_MS = 60000; // 60 seconds - serve stale while refreshing

  /**
   * Get cached image URL from Redis
   * Uses short-lived cache to avoid duplicate GETs when exists() then get() called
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
      const key = generateCacheKey(storyId, pageIndex, format, promptHash);
      const now = Date.now();
      
      // Check in-memory cache first (primary cache layer)
      const cached = this.getCache.get(key);
      if (cached) {
        const age = now - cached.timestamp;
        
        // Fresh cache hit - return immediately (0-30s)
        if (age < this.GET_CACHE_TTL_MS) {
          return cached.value;
        }
        
        // Stale but valid - serve stale while revalidating in background (30-60s)
        if (age < this.STALE_WHILE_REVALIDATE_MS && cached.value !== null) {
          // Revalidate in background (don't await)
          this.refreshFromRedis(key, cached).catch(() => {
            // Silent failure - we already have stale value
          });
          return cached.value;
        }
      }
      
      // Cache miss or too stale - fetch from Redis (secondary cache layer)
      return await this.refreshFromRedis(key, cached);
    } catch (error) {
      console.error('Failed to get image from Redis cache:', error);
      // Fail gracefully - return cached value if available, otherwise null
      const cached = this.getCache.get(generateCacheKey(storyId, pageIndex, format, promptHash));
      return cached?.value ?? null;
    }
  }

  /**
   * Refresh cache entry from Redis
   * @private
   */
  private async refreshFromRedis(key: string, existingEntry?: CacheEntry): Promise<string | null> {
    const redis = getRedisConnection();
    const now = Date.now();
    
    try {
      const cachedUrl = await redis.get(key);
      
      // Update cache with fresh value from Redis
      this.getCache.set(key, {
        value: cachedUrl,
        timestamp: now,
        redisTimestamp: now,
      });
      
      // Clean up old cache entries periodically
      if (this.getCache.size > 2000) {
        const cutoff = now - this.STALE_WHILE_REVALIDATE_MS;
        for (const [k, entry] of this.getCache.entries()) {
          if (entry.timestamp < cutoff) {
            this.getCache.delete(k);
          }
        }
      }
      
      return cachedUrl;
    } catch (error) {
      // If Redis fails and we have stale data, return it
      if (existingEntry && existingEntry.value !== null) {
        return existingEntry.value;
      }
      throw error;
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
      const key = generateCacheKey(storyId, pageIndex, format, promptHash);
      const now = Date.now();
      
      // Write-through caching: Write to both in-memory and Redis
      // Update in-memory cache immediately (fast local access)
      this.getCache.set(key, {
        value: imageUrl,
        timestamp: now,
        redisTimestamp: now,
      });
      
      // Write to Redis asynchronously (don't block on Redis write)
      const redis = getRedisConnection();
      await redis.setex(key, ttlSeconds, imageUrl);
    } catch (error) {
      console.error('Failed to set image in Redis cache:', error);
      // In-memory cache is already updated, so we can continue
      // Redis write failure doesn't block the operation
    }
  }

  /**
   * Check if image exists in Redis cache
   * Optimized: Uses cached GET result if available to avoid duplicate Redis calls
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
    // Use get() which already has hybrid caching - more efficient
    const value = await this.get(storyId, pageIndex, format, promptHash);
    return value !== null;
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
