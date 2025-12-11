/**
 * Video Cache Service
 * @deprecated Video processing has been removed
 */

import { createVideoCoordinationService } from '@/services/video-coordination';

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
 * Encapsulates video caching logic using coordination service
 */
export class VideoCacheService {
  private coordination = createVideoCoordinationService();

  /**
   * Generate cache key for processed video
   */
  generateCacheKey(params: CacheKeyParams): string {
    const cache = this.coordination.getVideoCache();
    return cache.generateKey('processed-video', {
      videoUri: params.videoUri,
      audioId: params.audioId,
      extensionConfig: params.extensionConfig,
    });
  }

  /**
   * Get cached video result
   */
  get(key: string): CacheEntry | null {
    const cache = this.coordination.getVideoCache();
    const cached = cache.get(key);

    if (!cached) {
      return null;
    }

    return {
      videoUrl: cached.videoUrl,
      videoUri: cached.videoUri,
    };
  }

  /**
   * Set cached video result
   */
  set(key: string, entry: CacheEntry): void {
    const cache = this.coordination.getVideoCache();
    cache.set(key, entry);
  }

  /**
   * Cache processed video result
   */
  cacheProcessedVideo(
    params: CacheKeyParams,
    result: CacheEntry
  ): void {
    const key = this.generateCacheKey(params);
    this.set(key, result);
  }
}
