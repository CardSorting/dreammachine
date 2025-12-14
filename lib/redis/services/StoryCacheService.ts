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
export class StoryCacheService {
  // Simple per-instance cache to avoid duplicate GETs when exists() then get() called
  private readonly getCache = new Map<string, { value: Story | null; timestamp: number }>();
  private readonly GET_CACHE_TTL_MS = 1000; // 1 second - very short, just for same-operation deduplication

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
      
      // Check short-lived cache to avoid duplicate GETs
      const cached = this.getCache.get(key);
      if (cached && (now - cached.timestamp) < this.GET_CACHE_TTL_MS) {
        return cached.value;
      }
      
      const redis = getRedisConnection();
      const cachedData = await redis.get(key);
      
      if (!cachedData) {
        // Cache null result too
        this.getCache.set(key, { value: null, timestamp: now });
        return null;
      }
      
      const story = JSON.parse(cachedData) as Story;
      
      // Cache the result
      this.getCache.set(key, { value: story, timestamp: now });
      
      // Clean up old cache entries
      if (this.getCache.size > 500) {
        const cutoff = now - this.GET_CACHE_TTL_MS;
        for (const [k, entry] of this.getCache.entries()) {
          if (entry.timestamp < cutoff) {
            this.getCache.delete(k);
          }
        }
      }
      
      return story;
    } catch (error) {
      console.error('Failed to get story from Redis cache:', error);
      // Fail gracefully - return null so generation can proceed
      return null;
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
      const redis = getRedisConnection();
      const key = generateCacheKey(inputHash, type);
      await redis.setex(key, ttlSeconds, JSON.stringify(story));
      
      // Update cache with new value
      this.getCache.set(key, { value: story, timestamp: Date.now() });
    } catch (error) {
      console.error('Failed to set story in Redis cache:', error);
      // Don't throw - caching is optional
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
    try {
      const key = generateCacheKey(inputHash, type);
      const now = Date.now();
      
      // Check cache first to avoid duplicate GET
      const cached = this.getCache.get(key);
      if (cached && (now - cached.timestamp) < this.GET_CACHE_TTL_MS) {
        return cached.value !== null;
      }
      
      const redis = getRedisConnection();
      // Use GET instead of EXISTS - if value exists, key exists
      // This is more efficient as GET is commonly used after EXISTS anyway
      const value = await redis.get(key);
      
      // Parse and cache the result
      const story = value ? JSON.parse(value) as Story : null;
      this.getCache.set(key, { value: story, timestamp: now });
      
      return value !== null;
    } catch (error) {
      console.error('Failed to check story existence in Redis cache:', error);
      return false;
    }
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
