/**
 * Image Element Cache
 * Specialized cache for HTMLImageElement with proper memory management
 * 
 * @module services/shared/memory/ImageElementCache
 */

import {
  IImageElementCache,
  ICacheConfig,
  ICacheEntry,
  EvictionContext,
} from './interfaces';
import { IndexedCacheManager } from './BaseCacheManager';
import { EvictionStrategyFactory } from './EvictionStrategies';
import { MemoryConfig, BufferConfig } from './config';

/**
 * Cache for HTMLImageElement instances
 * Properly disposes images to free memory and prevent leaks
 */
export class ImageElementCache 
  extends IndexedCacheManager<HTMLImageElement> 
  implements IImageElementCache 
{
  constructor(config?: Partial<ICacheConfig>) {
    super(
      {
        ...MemoryConfig.imageElementCache,
        ...config,
      },
      EvictionStrategyFactory.createVideoOptimized() as any // Composite strategy
    );
  }

  /**
   * Override disposeEntry to properly cleanup HTMLImageElement
   * This is critical to prevent memory leaks
   */
  protected override disposeEntry(
    key: number,
    entry: ICacheEntry<HTMLImageElement>
  ): void {
    const img = entry.value;
    if (img) {
      // Clear event handlers to prevent memory leaks
      img.onload = null;
      img.onerror = null;
      // Setting src to empty helps browsers release memory
      img.src = '';
    }
  }

  /**
   * Dispose a specific image
   */
  disposeImage(index: number): void {
    this.delete(index);
  }

  /**
   * Cleanup images outside the active window around current position
   */
  cleanupAroundPosition(currentIndex: number, buffer?: number): number {
    const effectiveBuffer = buffer ?? (BufferConfig.lookbackBuffer + BufferConfig.lookaheadBuffer);
    return super.cleanupAroundPosition(currentIndex, effectiveBuffer);
  }

  /**
   * Get image with position-based cleanup
   * Combines get with automatic cleanup of distant entries
   */
  getWithCleanup(index: number): HTMLImageElement | undefined {
    // Trigger cleanup based on current position
    this.cleanup({ currentPosition: index });
    return this.get(index);
  }

  /**
   * Set image with automatic eviction
   */
  setWithEviction(index: number, image: HTMLImageElement): void {
    // Cleanup before adding if at capacity
    if (this.size() >= this.config.maxSize) {
      this.cleanup({ currentPosition: index });
    }
    this.set(index, image);
  }

  /**
   * Get estimated memory usage
   */
  getEstimatedMemoryUsage(): { images: number; estimatedBytes: number } {
    let estimatedBytes = 0;

    for (const entry of this.cache.values()) {
      const img = entry.value;
      if (img && img.width > 0 && img.height > 0) {
        // Estimate: 4 bytes per pixel (RGBA)
        estimatedBytes += img.width * img.height * 4;
      }
    }

    return {
      images: this.size(),
      estimatedBytes,
    };
  }
}

// Singleton instance for video rendering
let imageElementCacheInstance: ImageElementCache | null = null;

/**
 * Get the shared image element cache singleton
 */
export function getImageElementCache(): ImageElementCache {
  if (!imageElementCacheInstance) {
    imageElementCacheInstance = new ImageElementCache();
  }
  return imageElementCacheInstance;
}

/**
 * Reset the image element cache (for testing or full cleanup)
 */
export function resetImageElementCache(): void {
  if (imageElementCacheInstance) {
    imageElementCacheInstance.dispose();
    imageElementCacheInstance = null;
  }
}
