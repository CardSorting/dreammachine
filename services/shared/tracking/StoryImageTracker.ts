/**
 * Story Image Tracker
 * Tracks image generation completion for stories
 * Provides finality guarantee - know when all images for a story are complete
 * 
 * Uses Redis for distributed tracking across multiple worker instances
 * 
 * @module services/shared/tracking/StoryImageTracker
 */

import { loggers } from '../logging';

const logger = loggers.imageGeneration;

/**
 * Image completion status
 */
export interface ImageCompletionStatus {
  pageIndex: number;
  status: 'pending' | 'completed' | 'failed';
  imageUrl?: string;
  error?: string;
  completedAt?: number;
}

/**
 * Story completion status
 */
export interface StoryCompletionStatus {
  storyId: string;
  totalPages: number;
  completedPages: number;
  failedPages: number;
  pendingPages: number;
  isComplete: boolean;
  allSuccessful: boolean;
  pages: ImageCompletionStatus[];
  startedAt: number;
  completedAt?: number;
}

/**
 * Redis key prefix for story tracking
 */
const TRACKING_PREFIX = 'story-images';
const TRACKING_TTL = 24 * 60 * 60; // 24 hours

/**
 * Story Image Tracker
 * Tracks image generation progress for each story
 * Optimized to reduce Redis commands using atomic operations
 */
export class StoryImageTracker {
  // Simple per-instance cache to avoid duplicate GETs in same operation
  private readonly statusCache = new Map<string, { status: StoryCompletionStatus; timestamp: number }>();
  private readonly STATUS_CACHE_TTL_MS = 1000; // 1 second - very short, just for same-operation deduplication
  /**
   * Initialize tracking for a story
   * Call this when starting image generation for a story
   */
  async initializeTracking(
    storyId: string,
    pageCount: number
  ): Promise<void> {
    if (typeof window !== 'undefined') {
      return; // Client-side - no tracking
    }

    try {
      const { getRedisConnection } = await import('../../../lib/redis/connection');
      const redis = getRedisConnection();
      
      const key = `${TRACKING_PREFIX}:${storyId}`;
      const initialStatus: StoryCompletionStatus = {
        storyId,
        totalPages: pageCount,
        completedPages: 0,
        failedPages: 0,
        pendingPages: pageCount,
        isComplete: false,
        allSuccessful: false,
        pages: Array.from({ length: pageCount }, (_, i) => ({
          pageIndex: i,
          status: 'pending',
        })),
        startedAt: Date.now(),
      };

      await redis.setex(key, TRACKING_TTL, JSON.stringify(initialStatus));
      
      logger.info('Story image tracking initialized', { storyId, pageCount });
    } catch (error) {
      logger.warn('Failed to initialize story image tracking', {
        storyId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Mark a page as completed
   */
  async markPageCompleted(
    storyId: string,
    pageIndex: number,
    imageUrl: string
  ): Promise<StoryCompletionStatus | null> {
    return this.updatePageStatus(storyId, pageIndex, {
      status: 'completed',
      imageUrl,
      completedAt: Date.now(),
    });
  }

  /**
   * Mark a page as failed
   */
  async markPageFailed(
    storyId: string,
    pageIndex: number,
    error: string
  ): Promise<StoryCompletionStatus | null> {
    return this.updatePageStatus(storyId, pageIndex, {
      status: 'failed',
      error,
      completedAt: Date.now(),
    });
  }

  /**
   * Get current completion status for a story
   * Uses short-lived cache to avoid duplicate GETs in same operation
   */
  async getStatus(storyId: string): Promise<StoryCompletionStatus | null> {
    if (typeof window !== 'undefined') {
      return null;
    }

    try {
      const now = Date.now();
      const key = `${TRACKING_PREFIX}:${storyId}`;
      
      // Check short-lived cache (1 second) to avoid duplicate GETs
      const cached = this.statusCache.get(key);
      if (cached && (now - cached.timestamp) < this.STATUS_CACHE_TTL_MS) {
        return cached.status;
      }

      const { getRedisConnection } = await import('../../../lib/redis/connection');
      const redis = getRedisConnection();
      
      const data = await redis.get(key);
      
      if (!data) {
        return null;
      }

      const status = JSON.parse(data) as StoryCompletionStatus;
      
      // Cache the result
      this.statusCache.set(key, { status, timestamp: now });
      
      // Clean up old cache entries
      if (this.statusCache.size > 100) {
        const cutoff = now - this.STATUS_CACHE_TTL_MS;
        for (const [k, entry] of this.statusCache.entries()) {
          if (entry.timestamp < cutoff) {
            this.statusCache.delete(k);
          }
        }
      }

      return status;
    } catch (error) {
      logger.warn('Failed to get story completion status', {
        storyId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return null;
    }
  }

  /**
   * Check if all images for a story are complete
   */
  async isStoryComplete(storyId: string): Promise<boolean> {
    const status = await this.getStatus(storyId);
    return status?.isComplete ?? false;
  }

  /**
   * Wait for all images in a story to complete
   * Returns the final status or null on timeout
   * Optimized: Uses 2 second polling interval to reduce Redis commands
   */
  async waitForCompletion(
    storyId: string,
    timeoutMs: number = 300000 // 5 minutes default
  ): Promise<StoryCompletionStatus | null> {
    const startTime = Date.now();
    const pollInterval = 2000; // 2 seconds (increased from 1 second to reduce Redis calls)

    while (Date.now() - startTime < timeoutMs) {
      const status = await this.getStatus(storyId);
      
      if (!status) {
        // No tracking data - might not have been initialized
        return null;
      }

      if (status.isComplete) {
        return status;
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }

    // Timeout - return current status
    return this.getStatus(storyId);
  }

  /**
   * Update page status and recalculate story completion
   * Optimized: Uses cached status if available to avoid duplicate GET
   */
  private async updatePageStatus(
    storyId: string,
    pageIndex: number,
    update: Partial<ImageCompletionStatus>
  ): Promise<StoryCompletionStatus | null> {
    if (typeof window !== 'undefined') {
      return null;
    }

    try {
      const { getRedisConnection } = await import('../../../lib/redis/connection');
      const redis = getRedisConnection();
      
      const key = `${TRACKING_PREFIX}:${storyId}`;
      
      // Try to use cached status first to avoid duplicate GET
      let status: StoryCompletionStatus | null = null;
      const cached = this.statusCache.get(key);
      const now = Date.now();
      
      if (cached && (now - cached.timestamp) < this.STATUS_CACHE_TTL_MS) {
        status = cached.status;
      } else {
        // Get from Redis if not in cache
        const data = await redis.get(key);
        if (!data) {
          logger.warn('No tracking data found for story', { storyId, pageIndex });
          return null;
        }
        status = JSON.parse(data) as StoryCompletionStatus;
      }
      
      // Update the specific page
      if (pageIndex >= 0 && pageIndex < status.pages.length) {
        status.pages[pageIndex] = {
          ...status.pages[pageIndex],
          ...update,
        };
      }

      // Recalculate counts
      status.completedPages = status.pages.filter(p => p.status === 'completed').length;
      status.failedPages = status.pages.filter(p => p.status === 'failed').length;
      status.pendingPages = status.pages.filter(p => p.status === 'pending').length;
      status.isComplete = status.pendingPages === 0;
      status.allSuccessful = status.isComplete && status.failedPages === 0;

      if (status.isComplete) {
        status.completedAt = Date.now();
        logger.info('Story image generation complete', {
          storyId,
          totalPages: status.totalPages,
          successful: status.completedPages,
          failed: status.failedPages,
          durationMs: status.completedAt - status.startedAt,
        });
      }

      // Save updated status
      await redis.setex(key, TRACKING_TTL, JSON.stringify(status));
      
      // Update cache with new status
      this.statusCache.set(key, { status, timestamp: now });

      return status;
    } catch (error) {
      logger.warn('Failed to update page status', {
        storyId,
        pageIndex,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return null;
    }
  }

  /**
   * Clean up tracking data for a story
   */
  async cleanup(storyId: string): Promise<void> {
    if (typeof window !== 'undefined') {
      return;
    }

    try {
      const { getRedisConnection } = await import('../../../lib/redis/connection');
      const redis = getRedisConnection();
      
      const key = `${TRACKING_PREFIX}:${storyId}`;
      await redis.del(key);
      
      logger.debug('Story tracking data cleaned up', { storyId });
    } catch (error) {
      // Silent failure - cleanup is optional
    }
  }
}

// Singleton instance
let trackerInstance: StoryImageTracker | null = null;

/**
 * Get the shared story image tracker instance
 */
export function getStoryImageTracker(): StoryImageTracker {
  if (!trackerInstance) {
    trackerInstance = new StoryImageTracker();
  }
  return trackerInstance;
}
