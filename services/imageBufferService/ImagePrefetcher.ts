/**
 * Handles prefetching of upcoming images
 * Implements intelligent prefetching strategy with throttling
 * Coordinates with StoryImageGenerationCoordinator for priority-based generation
 * 
 * @module services/imageBufferService/ImagePrefetcher
 */

import { ImageCacheManager } from './ImageCacheManager';
import { ImageBufferConfig } from './types';
import { getStoryImageGenerationCoordinator } from './StoryImageGenerationCoordinator';
import { Story } from '../../types';
import {
  getMemoryPressureMonitor,
  RateLimiter,
} from '../shared/memory';
import { createLogger } from '../shared/logging';

const logger = createLogger('ImagePrefetcher');

/**
 * Minimum delay between prefetch requests (ms)
 */
const PREFETCH_RATE_LIMIT_MS = 100;

/**
 * Manages prefetching of upcoming images
 * Prevents duplicate prefetch requests
 * Uses StoryImageGenerationCoordinator for coordinated, priority-based generation
 * Includes rate limiting to prevent overwhelming the system
 */
export class ImagePrefetcher {
  private coordinator = getStoryImageGenerationCoordinator();
  private memoryMonitor = getMemoryPressureMonitor();
  private rateLimiter = new RateLimiter(PREFETCH_RATE_LIMIT_MS);
  private lastPrefetchIndex = -1;
  private prefetchInFlight = 0;
  private readonly maxInFlight = 2; // Maximum concurrent prefetches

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
   * Respects memory pressure and rate limits
   * 
   * @param currentIndex - Current page index
   * @param totalPages - Total number of pages in the story
   */
  prefetch(currentIndex: number, totalPages: number): void {
    // Skip prefetch under memory pressure
    const pressureLevel = this.memoryMonitor.getCurrentLevel();
    if (pressureLevel !== 'normal') {
      if (pressureLevel === 'critical') {
        logger.debug('Prefetch skipped due to critical memory pressure');
      }
      return;
    }

    // Skip if too many prefetches in flight
    if (this.prefetchInFlight >= this.maxInFlight) {
      return;
    }

    // Deduplicate - don't repeat for same index
    if (currentIndex === this.lastPrefetchIndex) {
      return;
    }
    this.lastPrefetchIndex = currentIndex;

    // Use coordinator for queue-based prefetching
    if (this.story && this.styleModifier !== undefined) {
      this.prefetchWithCoordinator(currentIndex, totalPages);
    }
  }

  /**
   * Prefetch using StoryImageGenerationCoordinator for priority-based queue job submission
   * Includes rate limiting and memory pressure checks
   */
  private prefetchWithCoordinator(currentIndex: number, totalPages: number): void {
    if (!this.story || this.styleModifier === undefined) return;

    const storyId = this.story.id;
    if (!storyId) {
      // Cannot prefetch without story ID (required for queue-based generation)
      return;
    }

    // Limit prefetch window under moderate memory usage
    const prefetchWindow = Math.min(this.config.windowSize, 2);

    for (let i = 1; i <= prefetchWindow; i++) {
      const nextIndex = currentIndex + i;
      
      if (nextIndex >= totalPages) {
        break;
      }

      // Check memory pressure before each prefetch
      if (this.memoryMonitor.getCurrentLevel() !== 'normal') {
        break;
      }

      // Check in-flight limit
      if (this.prefetchInFlight >= this.maxInFlight) {
        break;
      }

      const page = this.story.pages[nextIndex];
      if (!page) continue;

      // Skip if already has image data
      if (page.imageData) continue;

      // Only prefetch if not already cached or pending
      if (!this.cacheManager.has(nextIndex) && !this.cacheManager.isPending(nextIndex)) {
        this.prefetchInFlight++;

        // Use coordinator with low priority for prefetching
        // Apply rate limiting
        this.rateLimiter.execute(async () => {
          try {
            await this.coordinator.requestGeneration(
              nextIndex,
              page.imagePrompt,
              this.styleModifier!,
              storyId,
              'low' // Low priority for prefetch
            );
          } catch (error) {
            // Silently handle prefetch errors to avoid noise
            if (this.config.isTestMode) {
              logger.debug('Prefetch failed', { index: nextIndex, error });
            }
          } finally {
            this.prefetchInFlight = Math.max(0, this.prefetchInFlight - 1);
          }
        });
      }
    }
  }
}
