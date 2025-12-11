/**
 * Redis Rate Limiter Service
 * Provides distributed rate limiting using Redis
 * Uses fixed window counter algorithm for simplicity and efficiency
 * 
 * @module lib/redis/services/RateLimiterService
 * @server-only This file should NEVER be imported in client-side code
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Rate limiter service can only be used on the server');
}

import { getRedisConnection } from '../connection';

/**
 * Redis Rate Limiter Service
 * Handles rate limiting using Redis fixed window counter
 */
export class RateLimiterService {
  /**
   * Check if user has exceeded rate limit
   * 
   * @param userId - User ID
   * @param callType - Type of call ('text' or 'audio')
   * @param maxCalls - Maximum number of calls allowed
   * @param windowMinutes - Time window in minutes
   * @returns True if rate limit exceeded, false otherwise
   */
  async checkLimit(
    userId: string,
    callType: 'text' | 'audio',
    maxCalls: number,
    windowMinutes: number
  ): Promise<boolean> {
    const count = await this.increment(userId, callType, windowMinutes);
    return count > maxCalls;
  }

  /**
   * Increment rate limit counter for user
   * Returns current count after increment
   * 
   * @param userId - User ID
   * @param callType - Type of call ('text' or 'audio')
   * @param windowMinutes - Time window in minutes
   * @returns Current count after increment
   */
  async increment(userId: string, callType: 'text' | 'audio', windowMinutes: number): Promise<number> {
    try {
      const redis = getRedisConnection();
      
      // Calculate window start (current time rounded to window boundary)
      const windowStart = Math.floor(Date.now() / (windowMinutes * 60 * 1000));
      const key = `rate:limit:${userId}:${callType}:${windowStart}`;
      
      // Increment counter (atomic operation)
      const count = await redis.incr(key);
      
      // Set TTL on first increment (only needed once per window)
      if (count === 1) {
        await redis.expire(key, windowMinutes * 60);
      }
      
      return count;
    } catch (error) {
      console.error('Failed to increment rate limit counter:', error);
      // Fail open - allow request if Redis is unavailable
      return 0;
    }
  }

  /**
   * Get current rate limit count for user
   * 
   * @param userId - User ID
   * @param callType - Type of call ('text' or 'audio')
   * @param windowMinutes - Time window in minutes
   * @returns Current count or 0 if not found
   */
  async getCount(userId: string, callType: 'text' | 'audio', windowMinutes: number): Promise<number> {
    try {
      const redis = getRedisConnection();
      const windowStart = Math.floor(Date.now() / (windowMinutes * 60 * 1000));
      const key = `rate:limit:${userId}:${callType}:${windowStart}`;
      
      const count = await redis.get(key);
      return count ? parseInt(count, 10) : 0;
    } catch (error) {
      console.error('Failed to get rate limit count:', error);
      return 0;
    }
  }

  /**
   * Reset rate limit for user
   * 
   * @param userId - User ID
   * @param callType - Type of call ('text' or 'audio')
   */
  async reset(userId: string, callType: 'text' | 'audio'): Promise<void> {
    try {
      const redis = getRedisConnection();
      
      // Delete all rate limit keys for this user and call type
      // Pattern: rate:limit:{userId}:{callType}:*
      const pattern = `rate:limit:${userId}:${callType}:*`;
      const keys = await redis.keys(pattern);
      
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (error) {
      console.error('Failed to reset rate limit:', error);
      // Don't throw - reset is optional
    }
  }
}

/**
 * Get or create the rate limiter service instance
 * Singleton pattern for consistency
 */
let rateLimiterServiceInstance: RateLimiterService | null = null;

export function getRateLimiterService(): RateLimiterService {
  if (!rateLimiterServiceInstance) {
    rateLimiterServiceInstance = new RateLimiterService();
  }
  return rateLimiterServiceInstance;
}
