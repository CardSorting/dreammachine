/**
 * Redis Story Cache Service
 * Provides persistent caching for generated stories using Redis
 * Enables cross-session and cross-instance story sharing
 * 
 * Optimized to reduce duplicate Redis operations
 * 
 * @module lib/redis/services/StoryCacheService
 * @server-only This file should NEVER be imported in client-side code
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Story cache service can only be used on the server');
}

import { getRedisConnection } from '../connection';
import type { Story } from '@/types';
import { StoryCacheKeyGenerator } from '../utils/StoryCacheKeyGenerator';

/**
 * Redis key prefix for story cache
 */
const STORY_CACHE_PREFIX = 'story:cache';

/**
 * Default TTL for cached stories (7 days in seconds)
 */
const DEFAULT_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Generate Redis cache key for a story
 * 
 * @param inputHash - Hash of the input
 * @param type - Type of input ('text' or 'audio')
 * @returns Redis cache key
 */
function generateCacheKey(inputHash: string, type: 'text' | 'audio'): string {
  return StoryCacheKeyGenerator.generateCacheKey(inputHash, type);
}

/**
 * Redis Story Cache Service
 * Handles persistent caching of generated stories
 */
/**
 * Cache entry with stale-while-revalidate support
 */
interface StoryCacheEntry {
  value: Story | null;
  timestamp: number;
  redisTimestamp?: number; // When value was last confirmed from Redis
}

export class StoryCacheService {
  // Hybrid in-memory + Redis cache
  // Primary: In-memory (60s TTL) - stories change less frequently than images
  // Secondary: Redis (7 days TTL) - persistent storage across instances
  private readonly getCache = new Map<string, StoryCacheEntry>();
  private readonly GET_CACHE_TTL_MS = 60000; // 60 seconds - longer for stories
  private readonly STALE_WHILE_REVALIDATE_MS = 120000; // 120 seconds - serve stale while refreshing

  /**
   * Get cached story from Redis
   * Uses short-lived cache to avoid duplicate GETs when exists() then get() called
   * 
   * @param inputHash - Hash of the input
   * @param type - Type of input ('text' or 'audio')
   * @returns Cached story or null if not found
   */
  async get(inputHash: string, type: 'text' | 'audio'): Promise<Story | null> {
    try {
      const key = generateCacheKey(inputHash, type);
      const now = Date.now();
      
      // Check in-memory cache first (primary cache layer)
      const cached = this.getCache.get(key);
      if (cached) {
        const age = now - cached.timestamp;
        
        // Fresh cache hit - return immediately (0-60s)
        if (age < this.GET_CACHE_TTL_MS) {
          return cached.value;
        }
        
        // Stale but valid - serve stale while revalidating in background (60-120s)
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
      console.error('Failed to get story from Redis cache:', error);
      // Fail gracefully - return cached value if available, otherwise null
      const cached = this.getCache.get(generateCacheKey(inputHash, type));
      return cached?.value ?? null;
    }
  }

  /**
   * Refresh cache entry from Redis
   * @private
   */
  private async refreshFromRedis(key: string, existingEntry?: StoryCacheEntry): Promise<Story | null> {
    const redis = getRedisConnection();
    const now = Date.now();
    
    try {
      const cachedData = await redis.get(key);
      
      if (!cachedData) {
        // Cache null result too
        this.getCache.set(key, {
          value: null,
          timestamp: now,
          redisTimestamp: now,
        });
        return null;
      }
      
      const story = JSON.parse(cachedData) as Story;
      
      // Update cache with fresh value from Redis
      this.getCache.set(key, {
        value: story,
        timestamp: now,
        redisTimestamp: now,
      });
      
      // Clean up old cache entries periodically
      if (this.getCache.size > 1000) {
        const cutoff = now - this.STALE_WHILE_REVALIDATE_MS;
        for (const [k, entry] of this.getCache.entries()) {
          if (entry.timestamp < cutoff) {
            this.getCache.delete(k);
          }
        }
      }
      
      return story;
    } catch (error) {
      // If Redis fails and we have stale data, return it
      if (existingEntry && existingEntry.value !== null) {
        return existingEntry.value;
      }
      throw error;
    }
  }

  /**
   * Set story in Redis cache
   * 
   * @param inputHash - Hash of the input
   * @param type - Type of input ('text' or 'audio')
   * @param story - Story to cache
   * @param ttlSeconds - Optional TTL in seconds (defaults to 7 days)
   */
  async set(
    inputHash: string,
    type: 'text' | 'audio',
    story: Story,
    ttlSeconds: number = DEFAULT_TTL_SECONDS
  ): Promise<void> {
    try {
      const key = generateCacheKey(inputHash, type);
      const now = Date.now();
      
      // Write-through caching: Write to both in-memory and Redis
      // Update in-memory cache immediately (fast local access)
      this.getCache.set(key, {
        value: story,
        timestamp: now,
        redisTimestamp: now,
      });
      
      // Write to Redis asynchronously (don't block on Redis write)
      const redis = getRedisConnection();
      await redis.setex(key, ttlSeconds, JSON.stringify(story));
    } catch (error) {
      console.error('Failed to set story in Redis cache:', error);
      // In-memory cache is already updated, so we can continue
      // Redis write failure doesn't block the operation
    }
  }

  /**
   * Check if story exists in Redis cache
   * Optimized: Uses cached GET result if available to avoid duplicate Redis calls
   * 
   * @param inputHash - Hash of the input
   * @param type - Type of input ('text' or 'audio')
   * @returns True if story exists in cache
   */
  async exists(inputHash: string, type: 'text' | 'audio'): Promise<boolean> {
    // Use get() which already has hybrid caching - more efficient
    const value = await this.get(inputHash, type);
    return value !== null;
  }

  /**
   * Invalidate cached story
   * 
   * @param inputHash - Hash of the input
   * @param type - Type of input ('text' or 'audio')
   */
  async invalidate(inputHash: string, type: 'text' | 'audio'): Promise<void> {
    try {
      const redis = getRedisConnection();
      const key = generateCacheKey(inputHash, type);
      await redis.del(key);
    } catch (error) {
      console.error('Failed to invalidate story in Redis cache:', error);
      // Don't throw - invalidation is optional
    }
  }
}

/**
 * Get or create the story cache service instance
 * Singleton pattern for consistency
 */
let storyCacheServiceInstance: StoryCacheService | null = null;

export function getStoryCacheService(): StoryCacheService {
  if (!storyCacheServiceInstance) {
    storyCacheServiceInstance = new StoryCacheService();
  }
  return storyCacheServiceInstance;
}
