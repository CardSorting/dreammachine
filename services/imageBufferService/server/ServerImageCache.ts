/**
 * Server-Side Image Cache Service
 * Implements IUnifiedImageCache with direct Redis and resource cache access
 * Used by server-side code only
 * 
 * @module services/imageBufferService/server/ServerImageCache
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Server image cache can only be used on the server');
}

import type { IUnifiedImageCache } from '../interfaces/IUnifiedImageCache';
import type { ImageFormat } from '../types';
import { getImageCacheService } from '../../../lib/redis/server';
import { getResourceCache } from '../../../services/shared/memory';

/**
 * Server-side image cache service
 * Uses direct Redis and resource cache access
 */
export class ServerImageCache implements IUnifiedImageCache {
  private readonly redisCache = getImageCacheService();

  /**
   * Get cached image data
   * Checks Redis first, then resource cache
   */
  async get(
    cacheKey: string,
    storyId?: string,
    pageIndex?: number,
    format?: ImageFormat,
    promptHash?: string
  ): Promise<string | null> {
    // Check Redis cache first (if storyId and pageIndex are provided)
    if (storyId !== undefined && pageIndex !== undefined && format && promptHash) {
      try {
        const cachedData = await this.redisCache.get(storyId, pageIndex, format, promptHash);
        
        // If found in Redis, also write to resource cache for faster subsequent access
        if (cachedData) {
          getResourceCache().writeResource(cacheKey, cachedData);
          return cachedData;
        }
      } catch (error) {
        // Fail gracefully - Redis caching is optional
        console.warn('Redis cache get failed:', error);
      }
    }
    
    // If not in Redis, check resource cache
    const resourceCacheData = getResourceCache().getCachedResource<string>(cacheKey);
    return resourceCacheData ?? null;
  }

  /**
   * Set cached image data
   * Writes to both Redis and resource cache
   */
  async set(
    cacheKey: string,
    value: string,
    storyId?: string,
    pageIndex?: number,
    format?: ImageFormat,
    promptHash?: string
  ): Promise<void> {
    // Write to resource cache (always available)
    getResourceCache().writeResource(cacheKey, value);
    
    // Also write to Redis cache if available (server-side)
    if (storyId !== undefined && pageIndex !== undefined && format && promptHash) {
      try {
        await this.redisCache.set(storyId, pageIndex, format, promptHash, value).catch(() => {
          // Fail gracefully - Redis caching is optional
        });
      } catch (error) {
        // Fail gracefully - Redis caching is optional
        console.warn('Redis cache set failed:', error);
      }
    }
  }

  /**
   * Check if image exists in cache
   */
  async exists(
    cacheKey: string,
    storyId?: string,
    pageIndex?: number,
    format?: ImageFormat,
    promptHash?: string
  ): Promise<boolean> {
    const result = await this.get(cacheKey, storyId, pageIndex, format, promptHash);
    return result !== null;
  }
}
