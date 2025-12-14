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
import type { Redis } from 'ioredis';

/**
 * Lua script for atomic increment with TTL
 * Increments the counter and sets TTL if this is the first increment
 * Returns the new count
 */
const INCR_WITH_TTL_SCRIPT = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[1])
  end
  return count
`;

/**
 * Redis Rate Limiter Service
 * Handles rate limiting using Redis fixed window counter
 * Optimized to reduce Redis commands using Lua scripts
 */
/**
 * In-memory cache entry for rate limit counts
 */
interface RateLimitCountCacheEntry {
  count: number;
  timestamp: number;
}

export class RateLimiterService {
  private incrWithTtlScript?: string;
  // Hybrid in-memory + Redis cache for rate limit counts
  // Primary: In-memory (10s TTL) - reduces Redis calls significantly
  // Secondary: Redis - source of truth for distributed rate limiting
  private readonly countCache = new Map<string, RateLimitCountCacheEntry>();
  private readonly COUNT_CACHE_TTL_MS = 10000; // 10 seconds - increased for better hit rates

  /**
   * Load Lua script for increment with TTL
   * Caches the script SHA for better performance
   */
  private async loadIncrWithTtlScript(redis: Redis): Promise<string> {
    if (!this.incrWithTtlScript) {
      // Load script and cache SHA
      const scriptSha = await redis.script('LOAD', INCR_WITH_TTL_SCRIPT);
      this.incrWithTtlScript = scriptSha as string;
    }
    return this.incrWithTtlScript;
  }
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
      
      // Use Lua script to atomically increment and set TTL in a single command
      // This reduces from 2 commands (INCR + EXPIRE) to 1 command
      try {
        const scriptSha = await this.loadIncrWithTtlScript(redis);
        const count = await redis.evalsha(scriptSha, 1, key, windowMinutes * 60) as number;
        
        // Invalidate cache for this user to ensure next getCount is accurate
        const cacheKey = `${userId}:${callType}:${windowStart}`;
        this.countCache.delete(cacheKey);
        
        return count;
      } catch (error) {
        // If script not loaded (e.g., Redis restart), fall back to loading it
        if (error instanceof Error && error.message.includes('NOSCRIPT')) {
          this.incrWithTtlScript = undefined; // Reset cache
          const scriptSha = await this.loadIncrWithTtlScript(redis);
          const count = await redis.evalsha(scriptSha, 1, key, windowMinutes * 60) as number;
          return count;
        }
        // Fallback to original method if Lua script fails
        const count = await redis.incr(key);
        if (count === 1) {
          await redis.expire(key, windowMinutes * 60);
        }
        return count;
      }
    } catch (error) {
      console.error('Failed to increment rate limit counter:', error);
      // Fail open - allow request if Redis is unavailable
      return 0;
    }
  }

  /**
   * Get current rate limit count for user
   * Uses in-memory cache to reduce Redis calls for repeated checks
   * 
   * @param userId - User ID
   * @param callType - Type of call ('text' or 'audio')
   * @param windowMinutes - Time window in minutes
   * @returns Current count or 0 if not found
   */
  async getCount(userId: string, callType: 'text' | 'audio', windowMinutes: number): Promise<number> {
    try {
      const now = Date.now();
      const windowStart = Math.floor(now / (windowMinutes * 60 * 1000));
      const cacheKey = `${userId}:${callType}:${windowStart}`;
      
      // Check in-memory cache first (3 second TTL)
      const cached = this.countCache.get(cacheKey);
      if (cached && (now - cached.timestamp) < this.COUNT_CACHE_TTL_MS) {
        return cached.count;
      }
      
      const redis = getRedisConnection();
      const key = `rate:limit:${userId}:${callType}:${windowStart}`;
      
      const countStr = await redis.get(key);
      const count = countStr ? parseInt(countStr, 10) : 0;
      
      // Cache the result
      this.countCache.set(cacheKey, { count, timestamp: now });
      
      // Clean up old cache entries (keep cache size reasonable)
      if (this.countCache.size > 1000) {
        const cutoff = now - this.COUNT_CACHE_TTL_MS;
        for (const [key, entry] of this.countCache.entries()) {
          if (entry.timestamp < cutoff) {
            this.countCache.delete(key);
          }
        }
      }
      
      return count;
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
      // Use SCAN instead of KEYS to avoid blocking the Redis server
      const pattern = `rate:limit:${userId}:${callType}:*`;
      const keysToDelete: string[] = [];
      
      // Use SCAN to find matching keys (non-blocking)
      const stream = redis.scanStream({
        match: pattern,
        count: 100,
      });
      
      stream.on('data', (keys: string[]) => {
        keysToDelete.push(...keys);
      });
      
      await new Promise<void>((resolve, reject) => {
        stream.on('end', resolve);
        stream.on('error', reject);
      });
      
      // Delete keys in batches to avoid command size limits
      if (keysToDelete.length > 0) {
        // Delete in batches of 100 to avoid command size limits
        for (let i = 0; i < keysToDelete.length; i += 100) {
          const batch = keysToDelete.slice(i, i + 100);
          await redis.del(...batch);
        }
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
