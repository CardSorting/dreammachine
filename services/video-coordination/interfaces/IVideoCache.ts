/**
 * Video Cache Service Interface
 */

/**
 * Cached video result
 */
export interface CachedVideoResult {
  videoUrl: string;
  videoUri?: string;
  timestamp: number;
  expiresAt: number;
}

/**
 * Cache key parameters
 */
export interface CacheKeyParams {
  videoUri?: string;
  audioId?: string;
  extensionConfig?: unknown;
  hash?: string;
  generationKey?: string;
}

/**
 * Video cache service interface
 */
export interface IVideoCacheService {
  /**
   * Generate cache key from parameters
   */
  generateKey(type: string, params: CacheKeyParams): string;

  /**
   * Get cached value
   */
  get(key: string): CachedVideoResult | null;

  /**
   * Set cache value
   */
  set(key: string, value: Omit<CachedVideoResult, 'timestamp' | 'expiresAt'>): void;

  /**
   * Invalidate cache entries matching pattern
   */
  invalidate(pattern: string): void;

  /**
   * Clear all cache entries
   */
  clear(): void;
}
