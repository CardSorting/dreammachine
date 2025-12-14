/**
 * Upload Cache Manager
 * Handles all cache operations during upload process
 * Ensures cache entries are preserved and updated correctly
 * 
 * @module services/shared/storage/upload/CacheManager
 */

import type { ICacheManager } from './interfaces';
import { loggers } from '../../logging';

const logger = loggers.storage;

/**
 * Upload Cache Manager Implementation
 * Manages cache operations with proper error handling and TTL management
 */
export class UploadCacheManager implements ICacheManager {
  /**
   * Get cached URL
   */
  async get(
    storyId: string,
    pageIndex: number,
    format: string,
    promptHash: string
  ): Promise<string | null> {
    try {
      const { getImageCacheService } = await import('../../../../lib/redis/services/ImageCacheService');
      const cacheService = getImageCacheService();
      
      return await cacheService.get(storyId, pageIndex, format as 'square' | 'portrait', promptHash);
    } catch (error) {
      logger.warn('Failed to get cache entry', {
        storyId,
        pageIndex,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return null;
    }
  }

  /**
   * Set cached URL with TTL
   */
  async set(
    storyId: string,
    pageIndex: number,
    format: string,
    promptHash: string,
    url: string,
    ttlSeconds: number
  ): Promise<void> {
    try {
      const { getImageCacheService } = await import('../../../../lib/redis/services/ImageCacheService');
      const cacheService = getImageCacheService();
      
      await cacheService.set(storyId, pageIndex, format as 'square' | 'portrait', promptHash, url, ttlSeconds);
      
      logger.debug('Cache entry set', {
        storyId,
        pageIndex,
        ttlSeconds,
        url: url.substring(0, 100),
      });
    } catch (error) {
      logger.warn('Failed to set cache entry', {
        storyId,
        pageIndex,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      // Don't throw - cache is optional
    }
  }

  /**
   * Preserve cache entry during upload
   * Reads existing entry and extends TTL to prevent purging
   */
  async preserve(
    storyId: string,
    pageIndex: number,
    format: string,
    promptHash: string,
    ttlSeconds: number = 7 * 24 * 60 * 60 // 7 days default
  ): Promise<string | null> {
    try {
      const cachedUrl = await this.get(storyId, pageIndex, format, promptHash);
      
      if (cachedUrl) {
        // Extend TTL to ensure it persists during upload
        await this.set(storyId, pageIndex, format, promptHash, cachedUrl, ttlSeconds);
        
        logger.debug('Cache entry preserved', {
          storyId,
          pageIndex,
          cachedUrl: cachedUrl.substring(0, 100),
          ttlSeconds,
        });
      }
      
      return cachedUrl;
    } catch (error) {
      logger.warn('Failed to preserve cache entry', {
        storyId,
        pageIndex,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return null;
    }
  }

  /**
   * Update cache with permanent URL after successful upload
   */
  async updateWithPermanent(
    storyId: string,
    pageIndex: number,
    format: string,
    promptHash: string,
    permanentUrl: string
  ): Promise<boolean> {
    try {
      // Use 30 day TTL for permanent URLs
      const permanentTtl = 30 * 24 * 60 * 60;
      await this.set(storyId, pageIndex, format, promptHash, permanentUrl, permanentTtl);
      
      logger.debug('Cache updated with permanent URL', {
        storyId,
        pageIndex,
        permanentUrl: permanentUrl.substring(0, 100),
      });
      
      return true;
    } catch (error) {
      logger.warn('Failed to update cache with permanent URL', {
        storyId,
        pageIndex,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  }

  /**
   * Ensure cache entry exists (for recovery after failed upload)
   */
  async ensureCacheEntry(
    storyId: string,
    pageIndex: number,
    format: string,
    promptHash: string,
    url: string,
    ttlSeconds: number = 7 * 24 * 60 * 60
  ): Promise<void> {
    try {
      // Check if entry exists
      const existing = await this.get(storyId, pageIndex, format, promptHash);
      
      if (!existing) {
        // Set entry if it doesn't exist
        await this.set(storyId, pageIndex, format, promptHash, url, ttlSeconds);
        
        logger.debug('Cache entry ensured', {
          storyId,
          pageIndex,
          url: url.substring(0, 100),
        });
      }
    } catch (error) {
      logger.warn('Failed to ensure cache entry', {
        storyId,
        pageIndex,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      // Don't throw - cache is optional
    }
  }
}
