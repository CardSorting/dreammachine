/**
 * Handles prefetching of upcoming images
 * Implements intelligent prefetching strategy
 * Coordinates with StoryImageGenerationCoordinator for priority-based generation
 * 
 * @module services/imageBufferService/ImagePrefetcher
 */

import { ImageCacheManager } from './ImageCacheManager';
import { ImageBufferConfig } from './types';
import { getStoryImageGenerationCoordinator } from './StoryImageGenerationCoordinator';
import { Story } from '../../types';

/**
 * Manages prefetching of upcoming images
 * Prevents duplicate prefetch requests
 * Uses StoryImageGenerationCoordinator for coordinated, priority-based generation
 */
export class ImagePrefetcher {
  private coordinator = getStoryImageGenerationCoordinator();

  constructor(
    private readonly cacheManager: ImageCacheManager,
    private readonly config: ImageBufferConfig,
    private readonly loadImage: (index: number) => Promise<HTMLImageElement | null>,
    private readonly story?: Story,
    private readonly styleModifier?: string
  ) {}

  /**
   * Prefetches images ahead of the current index
   * Only prefetches images that aren't already cached or pending
   * Uses StoryImageGenerationCoordinator for coordinated, priority-based generation
   * 
   * @param currentIndex - Current page index
   * @param totalPages - Total number of pages in the story
   */
  prefetch(currentIndex: number, totalPages: number): void {
    // If we have story and styleModifier, use coordinator for better coordination
    if (this.story && this.styleModifier !== undefined) {
      this.prefetchWithCoordinator(currentIndex, totalPages);
    } else {
      // Fallback to direct loading if coordinator not available
      this.prefetchDirect(currentIndex, totalPages);
    }
  }

  /**
   * Prefetch using StoryImageGenerationCoordinator for priority-based queuing
   */
  private prefetchWithCoordinator(currentIndex: number, totalPages: number): void {
    if (!this.story || this.styleModifier === undefined) return;

    for (let i = 1; i <= this.config.windowSize; i++) {
      const nextIndex = currentIndex + i;
      
      if (nextIndex >= totalPages) {
        break;
      }

      const page = this.story.pages[nextIndex];
      if (!page) continue;

      // Skip if already has image data
      if (page.imageData) continue;

      // Only prefetch if not already cached or pending
      if (!this.cacheManager.has(nextIndex) && !this.cacheManager.isPending(nextIndex)) {
        // Use coordinator with low priority for prefetching
        // This ensures visible pages get priority while prefetch happens in background
        const storyId = this.story?.id || '';
        if (storyId) {
          this.coordinator.requestGeneration(
            nextIndex,
            page.imagePrompt,
            this.styleModifier!,
            storyId,
            'low' // Low priority for prefetch
          ).catch((error) => {
            // Silently handle prefetch errors to avoid noise
            if (this.config.isTestMode) {
              console.debug(`Prefetch failed for index ${nextIndex}:`, error);
            }
          });
        }
      }
    }
  }

  /**
   * Direct prefetch (fallback when coordinator not available)
   */
  private prefetchDirect(currentIndex: number, totalPages: number): void {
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
