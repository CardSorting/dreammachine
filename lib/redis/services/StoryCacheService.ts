/**
 * Redis Story Cache Service
 * Provides persistent caching for generated stories using Redis
 * Enables cross-session and cross-instance story sharing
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
  /**
   * Get cached story from Redis
   * 
   * @param inputHash - Hash of the input
   * @param type - Type of input ('text' or 'audio')
   * @returns Cached story or null if not found
   */
  async get(inputHash: string, type: 'text' | 'audio'): Promise<Story | null> {
    try {
      const redis = getRedisConnection();
      const key = generateCacheKey(inputHash, type);
      const cached = await redis.get(key);
      
      if (!cached) {
        return null;
      }
      
      return JSON.parse(cached) as Story;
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
    } catch (error) {
      console.error('Failed to set story in Redis cache:', error);
      // Don't throw - caching is optional
    }
  }

  /**
   * Check if story exists in Redis cache
   * Optimized: Uses GET instead of EXISTS to avoid redundant command
   * (If caller needs the value, they can use get() directly)
   * 
   * @param inputHash - Hash of the input
   * @param type - Type of input ('text' or 'audio')
   * @returns True if story exists in cache
   */
  async exists(inputHash: string, type: 'text' | 'audio'): Promise<boolean> {
    try {
      const redis = getRedisConnection();
      const key = generateCacheKey(inputHash, type);
      // Use GET instead of EXISTS - if value exists, key exists
      // This is more efficient as GET is commonly used after EXISTS anyway
      const value = await redis.get(key);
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
