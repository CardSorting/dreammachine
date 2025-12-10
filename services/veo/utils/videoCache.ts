/**
 * Video cache service
 * Caches processed videos and audio blobs to avoid re-processing
 */

import { createHash } from 'crypto';
import type { VeoVideoExtensionConfig } from '../types';

export interface CachedVideoResult {
  videoUrl: string;
  videoUri?: string;
  timestamp: number;
  expiresAt: number;
}

export interface CacheKey {
  type: 'processed-video' | 'audio-blob' | 'video-download' | 'generation-request';
  videoUri?: string;
  audioId?: string;
  extensionConfig?: VeoVideoExtensionConfig;
  hash?: string;
  generationKey?: string; // For generation request caching
}

/**
 * Video cache implementation
 * Uses in-memory Map for server-side caching
 * Can be extended to use Redis for distributed caching
 */
export class VideoCache {
  private cache: Map<string, CachedVideoResult>;
  private readonly ttl: number;

  constructor(ttlMs: number = 24 * 60 * 60 * 1000) {
    // 24 hours default TTL
    this.cache = new Map();
    this.ttl = ttlMs;
  }

  /**
   * Generate cache key from parameters
   */
  generateKey(
    type: CacheKey['type'],
    params: {
      videoUri?: string;
      audioId?: string;
      extensionConfig?: VeoVideoExtensionConfig;
      generationKey?: string; // For generation request caching
    }
  ): string {
    const parts: string[] = [type];
    
    if (params.generationKey) {
      // Use pre-computed generation key
      parts.push(`gen:${params.generationKey}`);
      return parts.join('|');
    }
    
    if (params.videoUri) {
      parts.push(`video:${params.videoUri}`);
    }
    
    if (params.audioId) {
      parts.push(`audio:${params.audioId}`);
    }
    
    if (params.extensionConfig) {
      // Create hash of extension config for shorter key
      const configHash = createHash('sha256')
        .update(JSON.stringify(params.extensionConfig))
        .digest('hex')
        .substring(0, 16);
      parts.push(`ext:${configHash}`);
    }
    
    return parts.join('|');
  }

  /**
   * Get cached value
   */
  get(key: string): CachedVideoResult | null {
    const cached = this.cache.get(key);
    if (!cached) {
      return null;
    }
    
    // Check if expired
    if (Date.now() > cached.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    
    return cached;
  }

  /**
   * Set cache value
   */
  set(key: string, value: Omit<CachedVideoResult, 'timestamp' | 'expiresAt'>): void {
    const now = Date.now();
    this.cache.set(key, {
      ...value,
      timestamp: now,
      expiresAt: now + this.ttl,
    });
  }

  /**
   * Invalidate cache entries matching pattern
   */
  invalidate(pattern: string): void {
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Invalidate all cache entries for a specific video URI
   */
  invalidateVideo(videoUri: string): void {
    this.invalidate(`video:${videoUri}`);
  }

  /**
   * Invalidate all cache entries for a specific audio ID
   */
  invalidateAudio(audioId: string): void {
    this.invalidate(`audio:${audioId}`);
  }

  /**
   * Invalidate all cache entries for a specific story
   */
  invalidateStory(storyId: string): void {
    // Story invalidation would need storyId in the key
    // For now, we invalidate by video/audio patterns
    // This can be extended if needed
    this.invalidate(`story:${storyId}`);
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    keys: string[];
  } {
    // Clean expired entries first
    const now = Date.now();
    for (const [key, value] of this.cache.entries()) {
      if (now > value.expiresAt) {
        this.cache.delete(key);
      }
    }
    
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    };
  }
}

/**
 * Singleton cache instance
 */
let cacheInstance: VideoCache | null = null;

/**
 * Get or create the video cache instance
 */
export function getVideoCache(): VideoCache {
  if (!cacheInstance) {
    // Use environment variable for TTL if available, otherwise default to 24 hours
    const ttlMs = process.env.VEO_CACHE_TTL_MS 
      ? parseInt(process.env.VEO_CACHE_TTL_MS, 10)
      : 24 * 60 * 60 * 1000;
    cacheInstance = new VideoCache(ttlMs);
  }
  return cacheInstance;
}

/**
 * Reset cache instance (useful for testing)
 */
export function resetVideoCache(): void {
  cacheInstance = null;
}
