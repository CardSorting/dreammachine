/**
 * Video Cache Service
 * @deprecated Video processing has been removed
 */

// Placeholder type since VeoVideoExtensionConfig no longer exists
interface VeoVideoExtensionConfig {
  extensionSeconds: number;
  prompt?: string;
  maxExtensions?: number;
}

/**
 * Cache entry data
 */
export interface CacheEntry {
  readonly videoUrl: string;
  readonly videoUri?: string;
}

/**
 * Cache key parameters
 */
export interface CacheKeyParams {
  readonly videoUri: string;
  readonly audioId?: string;
  readonly extensionConfig?: VeoVideoExtensionConfig;
}

/**
 * Video Cache Service
 * @deprecated Video processing has been removed - all methods are no-ops
 */
export class VideoCacheService {
  /**
   * Generate cache key for processed video
   * @deprecated
   */
  generateCacheKey(params: CacheKeyParams): string {
    return '';
  }

  /**
   * Get cached video result
   * @deprecated
   */
  get(key: string): CacheEntry | null {
    return null;
  }

  /**
   * Set cached video result
   * @deprecated
   */
  set(key: string, entry: CacheEntry): void {
    // No-op
  }

  /**
   * Cache processed video result
   * @deprecated
   */
  cacheProcessedVideo(
    params: CacheKeyParams,
    result: CacheEntry
  ): void {
    // No-op
  }
}
