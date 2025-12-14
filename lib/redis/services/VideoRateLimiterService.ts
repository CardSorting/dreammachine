/**
 * Video Rate Limiter Service
 * Provides rate limiting for completed video generation
 * Uses Redis fixed window counter algorithm for hourly and daily limits
 * Only tracks successfully completed videos (not attempts)
 * 
 * @module lib/redis/services/VideoRateLimiterService
 * @server-only This file should NEVER be imported in client-side code
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Video rate limiter service can only be used on the server');
}

import { getRedisConnection } from '../connection';
import type { Redis } from 'ioredis';

/**
 * Lua script for atomic increment with TTL (for hourly and daily counters)
 * Increments both counters and sets TTL if this is the first increment
 * Returns array: [hourlyCount, dailyCount]
 */
const INCR_WITH_TTL_MULTI_SCRIPT = `
  local hourlyCount = redis.call('INCR', KEYS[1])
  local dailyCount = redis.call('INCR', KEYS[2])
  
  if hourlyCount == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[1])
  end
  
  if dailyCount == 1 then
    redis.call('EXPIRE', KEYS[2], ARGV[2])
  end
  
  return {hourlyCount, dailyCount}
`;

/**
 * Rate limit configuration
 */
export interface VideoRateLimitConfig {
  hourlyLimit: number;
  dailyLimit: number;
}

/**
 * Rate limit check result
 */
export interface VideoRateLimitResult {
  allowed: boolean;
  exceeded: boolean;
  hourlyCount: number;
  dailyCount: number;
  hourlyLimit: number;
  dailyLimit: number;
  nextResetHour?: number; // Timestamp when hourly limit resets
  nextResetDay?: number;  // Timestamp when daily limit resets
}

/**
 * Video Rate Limiter Service
 * Handles rate limiting for completed videos using Redis fixed window counter
 */
/**
 * In-memory cache entry for rate limit checks
 */
interface RateLimitCacheEntry {
  result: VideoRateLimitResult;
  timestamp: number;
}

export class VideoRateLimiterService {
  private readonly config: VideoRateLimitConfig;
  private incrWithTtlMultiScript?: string;
  // Hybrid in-memory + Redis cache for rate limit checks
  // Primary: In-memory (15s TTL) - reduces Redis calls significantly
  // Secondary: Redis - source of truth for distributed rate limiting
  private readonly checkCache = new Map<string, RateLimitCacheEntry>();
  private readonly CACHE_TTL_MS = 15000; // 15 seconds - increased for better hit rates

  constructor(config?: Partial<VideoRateLimitConfig>) {
    // Get limits from environment variables or use defaults
    const hourlyLimit = config?.hourlyLimit ?? parseInt(
      process.env.VIDEO_RATE_LIMIT_HOURLY || '20',
      10
    );
    const dailyLimit = config?.dailyLimit ?? parseInt(
      process.env.VIDEO_RATE_LIMIT_DAILY || '100',
      10
    );

    this.config = {
      hourlyLimit,
      dailyLimit,
    };
  }

  /**
   * Load Lua script for increment with TTL (multi-key)
   * Caches the script SHA for better performance
   */
  private async loadIncrWithTtlMultiScript(redis: Redis): Promise<string> {
    if (!this.incrWithTtlMultiScript) {
      // Load script and cache SHA
      const scriptSha = await redis.script('LOAD', INCR_WITH_TTL_MULTI_SCRIPT);
      this.incrWithTtlMultiScript = scriptSha as string;
    }
    return this.incrWithTtlMultiScript;
  }

  /**
   * Check if user can generate another video
   * Returns detailed result including counts and reset times
   * Uses in-memory cache to reduce Redis calls for repeated checks
   * 
   * @param userId - User ID
   * @returns Rate limit check result
   */
  async checkVideoLimit(userId: string): Promise<VideoRateLimitResult> {
    try {
      const now = Date.now();
      
      // Check in-memory cache first (5 second TTL)
      const cacheKey = `${userId}:${this.getHourlyWindowStart(now)}:${this.getDailyWindowStart(now)}`;
      const cached = this.checkCache.get(cacheKey);
      if (cached && (now - cached.timestamp) < this.CACHE_TTL_MS) {
        return cached.result;
      }
      
      const redis = getRedisConnection();
      
      // Calculate window boundaries
      const hourlyWindowStart = this.getHourlyWindowStart(now);
      const dailyWindowStart = this.getDailyWindowStart(now);
      
      // Get current counts using MGET to reduce from 2 commands to 1
      const hourlyKey = `video:rate:limit:${userId}:hour:${hourlyWindowStart}`;
      const dailyKey = `video:rate:limit:${userId}:day:${dailyWindowStart}`;
      
      const [hourlyCountStr, dailyCountStr] = await redis.mget(hourlyKey, dailyKey);
      
      const hourlyCount = hourlyCountStr ? parseInt(hourlyCountStr, 10) : 0;
      const dailyCount = dailyCountStr ? parseInt(dailyCountStr, 10) : 0;
      
      // Check if limits are exceeded
      const hourlyExceeded = hourlyCount >= this.config.hourlyLimit;
      const dailyExceeded = dailyCount >= this.config.dailyLimit;
      const exceeded = hourlyExceeded || dailyExceeded;
      
      // Calculate next reset times
      const nextResetHour = this.getNextHourlyReset(now);
      const nextResetDay = this.getNextDailyReset(now);
      
      const result: VideoRateLimitResult = {
        allowed: !exceeded,
        exceeded,
        hourlyCount,
        dailyCount,
        hourlyLimit: this.config.hourlyLimit,
        dailyLimit: this.config.dailyLimit,
        nextResetHour,
        nextResetDay,
      };
      
      // Cache the result
      this.checkCache.set(cacheKey, { result, timestamp: now });
      
      // Clean up old cache entries (keep cache size reasonable)
      if (this.checkCache.size > 1000) {
        const cutoff = now - this.CACHE_TTL_MS;
        for (const [key, entry] of this.checkCache.entries()) {
          if (entry.timestamp < cutoff) {
            this.checkCache.delete(key);
          }
        }
      }
      
      return result;
    } catch (error) {
      console.error('Failed to check video rate limit:', error);
      // Fail open - allow request if Redis is unavailable
      return {
        allowed: true,
        exceeded: false,
        hourlyCount: 0,
        dailyCount: 0,
        hourlyLimit: this.config.hourlyLimit,
        dailyLimit: this.config.dailyLimit,
      };
    }
  }

  /**
   * Increment completed video counter for user
   * Called when a video is successfully uploaded/completed
   * 
   * @param userId - User ID
   */
  async incrementCompletedVideo(userId: string): Promise<void> {
    try {
      const redis = getRedisConnection();
      
      const now = Date.now();
      
      // Calculate window boundaries
      const hourlyWindowStart = this.getHourlyWindowStart(now);
      const dailyWindowStart = this.getDailyWindowStart(now);
      
      // Invalidate cache for this user to ensure next check is accurate
      const cacheKey = `${userId}:${hourlyWindowStart}:${dailyWindowStart}`;
      this.checkCache.delete(cacheKey);
      
      // Increment counters
      const hourlyKey = `video:rate:limit:${userId}:hour:${hourlyWindowStart}`;
      const dailyKey = `video:rate:limit:${userId}:day:${dailyWindowStart}`;
      
      // Use Lua script to atomically increment both counters and set TTLs in a single command
      // This reduces from up to 4 commands (2 INCR + 2 EXPIRE) to 1 command
      try {
        const scriptSha = await this.loadIncrWithTtlMultiScript(redis);
        await redis.evalsha(
          scriptSha,
          2,
          hourlyKey,
          dailyKey,
          90 * 60,      // Hourly TTL: 1.5 hours
          36 * 60 * 60  // Daily TTL: 1.5 days
        );
      } catch (error) {
        // If script not loaded (e.g., Redis restart), fall back to loading it
        if (error instanceof Error && error.message.includes('NOSCRIPT')) {
          this.incrWithTtlMultiScript = undefined; // Reset cache
          const scriptSha = await this.loadIncrWithTtlMultiScript(redis);
          await redis.evalsha(
            scriptSha,
            2,
            hourlyKey,
            dailyKey,
            90 * 60,      // Hourly TTL: 1.5 hours
            36 * 60 * 60  // Daily TTL: 1.5 days
          );
        } else {
          // Fallback to original method if Lua script fails
          const [hourlyCount, dailyCount] = await Promise.all([
            redis.incr(hourlyKey),
            redis.incr(dailyKey),
          ]);
          
          const promises: Promise<unknown>[] = [];
          if (hourlyCount === 1) {
            promises.push(redis.expire(hourlyKey, 90 * 60));
          }
          if (dailyCount === 1) {
            promises.push(redis.expire(dailyKey, 36 * 60 * 60));
          }
          if (promises.length > 0) {
            await Promise.all(promises);
          }
        }
      }
    } catch (error) {
      console.error('Failed to increment completed video counter:', error);
      // Don't throw - we don't want to block video completion if counter fails
    }
  }

  /**
   * Get current completed video counts for user
   * 
   * @param userId - User ID
   * @returns Current counts for hourly and daily windows
   */
  async getCompletedVideoCounts(userId: string): Promise<{ hourly: number; daily: number }> {
    try {
      const redis = getRedisConnection();
      
      const now = Date.now();
      const hourlyWindowStart = this.getHourlyWindowStart(now);
      const dailyWindowStart = this.getDailyWindowStart(now);
      
      const hourlyKey = `video:rate:limit:${userId}:hour:${hourlyWindowStart}`;
      const dailyKey = `video:rate:limit:${userId}:day:${dailyWindowStart}`;
      
      // Use MGET to reduce from 2 commands to 1
      const [hourlyCountStr, dailyCountStr] = await redis.mget(hourlyKey, dailyKey);
      
      return {
        hourly: hourlyCountStr ? parseInt(hourlyCountStr, 10) : 0,
        daily: dailyCountStr ? parseInt(dailyCountStr, 10) : 0,
      };
    } catch (error) {
      console.error('Failed to get completed video counts:', error);
      return { hourly: 0, daily: 0 };
    }
  }

  /**
   * Reset rate limit for user (useful for testing or admin actions)
   * 
   * @param userId - User ID
   */
  async reset(userId: string): Promise<void> {
    try {
      const redis = getRedisConnection();
      
      // Delete all rate limit keys for this user
      // Use SCAN instead of KEYS to avoid blocking the Redis server
      const patterns = [
        `video:rate:limit:${userId}:hour:*`,
        `video:rate:limit:${userId}:day:*`,
      ];
      
      const keysToDelete: string[] = [];
      
      // Use SCAN to find matching keys (non-blocking)
      for (const pattern of patterns) {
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
      }
      
      // Delete keys in batches to avoid command size limits
      if (keysToDelete.length > 0) {
        // Delete in batches of 100 to avoid command size limits
        for (let i = 0; i < keysToDelete.length; i += 100) {
          const batch = keysToDelete.slice(i, i + 100);
          await redis.del(...batch);
        }
      }
    } catch (error) {
      console.error('Failed to reset video rate limit:', error);
      // Don't throw - reset is optional
    }
  }

  /**
   * Get hourly window start timestamp
   * Windows reset at the top of each hour (e.g., 1:00, 2:00, 3:00)
   */
  private getHourlyWindowStart(timestamp: number): number {
    const date = new Date(timestamp);
    // Set minutes, seconds, milliseconds to 0
    date.setMinutes(0, 0, 0);
    return Math.floor(date.getTime() / 1000); // Return as seconds
  }

  /**
   * Get daily window start timestamp
   * Windows reset at midnight UTC
   */
  private getDailyWindowStart(timestamp: number): number {
    const date = new Date(timestamp);
    // Set to midnight UTC
    date.setUTCHours(0, 0, 0, 0);
    return Math.floor(date.getTime() / 1000); // Return as seconds
  }

  /**
   * Get next hourly reset timestamp
   */
  private getNextHourlyReset(timestamp: number): number {
    const date = new Date(timestamp);
    // Move to next hour
    date.setHours(date.getHours() + 1);
    date.setMinutes(0, 0, 0);
    return date.getTime();
  }

  /**
   * Get next daily reset timestamp (midnight UTC)
   */
  private getNextDailyReset(timestamp: number): number {
    const date = new Date(timestamp);
    // Move to next day at midnight UTC
    date.setUTCDate(date.getUTCDate() + 1);
    date.setUTCHours(0, 0, 0, 0);
    return date.getTime();
  }

  /**
   * Get current configuration
   */
  getConfig(): Readonly<VideoRateLimitConfig> {
    return { ...this.config };
  }
}

/**
 * Get or create the video rate limiter service instance
 * Singleton pattern for consistency
 */
let videoRateLimiterServiceInstance: VideoRateLimiterService | null = null;

export function getVideoRateLimiterService(
  config?: Partial<VideoRateLimitConfig>
): VideoRateLimiterService {
  if (!videoRateLimiterServiceInstance) {
    videoRateLimiterServiceInstance = new VideoRateLimiterService(config);
  }
  return videoRateLimiterServiceInstance;
}

