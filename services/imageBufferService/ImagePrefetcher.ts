/**
 * Handles prefetching of upcoming images
 * Implements intelligent prefetching strategy
 * 
 * @module services/imageBufferService/ImagePrefetcher
 */

import { ImageCacheManager } from './ImageCacheManager';
import { ImageBufferConfig } from './types';

/**
 * Manages prefetching of upcoming images
 * Prevents duplicate prefetch requests
 */
export class ImagePrefetcher {
  constructor(
    private readonly cacheManager: ImageCacheManager,
    private readonly config: ImageBufferConfig,
    private readonly loadImage: (index: number) => Promise<HTMLImageElement | null>
  ) {}

  /**
   * Prefetches images ahead of the current index
   * Only prefetches images that aren't already cached or pending
   * 
   * @param currentIndex - Current page index
   * @param totalPages - Total number of pages in the story
   */
  prefetch(currentIndex: number, totalPages: number): void {
    for (let i = 1; i <= this.config.windowSize; i++) {
      const nextIndex = currentIndex + i;
      
      if (nextIndex >= totalPages) {
        break;
      }

      // Only prefetch if not already cached or pending
      if (!this.cacheManager.has(nextIndex) && !this.cacheManager.isPending(nextIndex)) {
        // Trigger load but don't await (fire and forget)
        this.loadImage(nextIndex).catch((error) => {
          // Silently handle prefetch errors to avoid noise
          if (this.config.isTestMode) {
            console.debug(`Prefetch failed for index ${nextIndex}:`, error);
          }
        });
      }
    }
  }
}
