/**
 * Cache Warmer
 * Pre-checks which images need generation before starting batch jobs
 * Reduces unnecessary job creation and improves performance
 * 
 * @module services/shared/cache/CacheWarmer
 */

import { loggers } from '../logging';

const logger = loggers.imageGeneration;

/**
 * Cache check result for a single page
 */
export interface PageCacheStatus {
  pageIndex: number;
  isCached: boolean;
  cacheKey?: string;
  cachedUrl?: string;
}

/**
 * Batch cache check result
 */
export interface CacheWarmingResult {
  storyId: string;
  totalPages: number;
  cachedCount: number;
  uncachedCount: number;
  uncachedPages: number[];
  cachedPages: PageCacheStatus[];
}

/**
 * Check which pages already have cached images
 * Uses bulk Redis operations for efficiency
 */
export async function warmCacheForStory(
  storyId: string,
  pages: Array<{ pageIndex: number; imagePrompt: string }>,
  format: 'square' | 'portrait' = 'square'
): Promise<CacheWarmingResult> {
  if (typeof window !== 'undefined') {
    // Client-side - no cache warming
    return {
      storyId,
      totalPages: pages.length,
      cachedCount: 0,
      uncachedCount: pages.length,
      uncachedPages: pages.map(p => p.pageIndex),
      cachedPages: [],
    };
  }

  const startTime = Date.now();
  
  try {
    const { getImageCacheService } = await import('../../../lib/redis/services/ImageCacheService');
    const { CacheKeyGenerator } = await import('../../imageBufferService/CacheKeyGenerator');
    
    const cacheService = getImageCacheService();
    
    // Build cache lookup requests
    const requests = pages.map(page => ({
      storyId,
      pageIndex: page.pageIndex,
      format,
      promptHash: CacheKeyGenerator.hashPrompt(page.imagePrompt),
    }));
    
    // Bulk cache lookup
    const cachedUrls = await cacheService.getMany(requests);
    
    // Process results
    const cachedPages: PageCacheStatus[] = [];
    const uncachedPages: number[] = [];
    
    for (const page of pages) {
      const promptHash = CacheKeyGenerator.hashPrompt(page.imagePrompt);
      const cacheKey = `image:${storyId}:${page.pageIndex}:${format}:${promptHash}`;
      const cachedUrl = cachedUrls.get(cacheKey);
      
      if (cachedUrl) {
        cachedPages.push({
          pageIndex: page.pageIndex,
          isCached: true,
          cacheKey,
          cachedUrl,
        });
      } else {
        uncachedPages.push(page.pageIndex);
      }
    }
    
    const duration = Date.now() - startTime;
    
    logger.info('Cache warming completed', {
      storyId,
      totalPages: pages.length,
      cachedCount: cachedPages.length,
      uncachedCount: uncachedPages.length,
      durationMs: duration,
    });
    
    return {
      storyId,
      totalPages: pages.length,
      cachedCount: cachedPages.length,
      uncachedCount: uncachedPages.length,
      uncachedPages,
      cachedPages,
    };
  } catch (error) {
    logger.warn('Cache warming failed, assuming all uncached', {
      storyId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    
    // On error, assume all pages need generation
    return {
      storyId,
      totalPages: pages.length,
      cachedCount: 0,
      uncachedCount: pages.length,
      uncachedPages: pages.map(p => p.pageIndex),
      cachedPages: [],
    };
  }
}

/**
 * Pre-fetch and populate cache for frequently accessed stories
 * Can be called during off-peak hours or on story access
 */
export async function prefetchStoryImages(
  storyId: string,
  pages: Array<{ pageIndex: number; imagePrompt: string; imageUrl?: string }>,
  format: 'square' | 'portrait' = 'square'
): Promise<number> {
  if (typeof window !== 'undefined') {
    return 0;
  }

  try {
    const { getImageCacheService } = await import('../../../lib/redis/services/ImageCacheService');
    const { CacheKeyGenerator } = await import('../../imageBufferService/CacheKeyGenerator');
    
    const cacheService = getImageCacheService();
    let prefetchedCount = 0;
    
    for (const page of pages) {
      if (page.imageUrl) {
        const promptHash = CacheKeyGenerator.hashPrompt(page.imagePrompt);
        
        // Check if already cached
        const existing = await cacheService.get(storyId, page.pageIndex, format, promptHash);
        
        if (!existing) {
          // Cache the URL
          await cacheService.set(storyId, page.pageIndex, format, promptHash, page.imageUrl);
          prefetchedCount++;
        }
      }
    }
    
    logger.debug('Prefetched images to cache', {
      storyId,
      prefetchedCount,
      totalPages: pages.length,
    });
    
    return prefetchedCount;
  } catch (error) {
    logger.warn('Prefetch failed', {
      storyId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return 0;
  }
}

/**
 * Invalidate and re-warm cache for a story
 * Used when images need to be regenerated
 */
export async function refreshCacheForStory(
  storyId: string,
  pageIndices?: number[]
): Promise<void> {
  if (typeof window !== 'undefined') {
    return;
  }

  try {
    const { getImageCacheService } = await import('../../../lib/redis/services/ImageCacheService');
    const cacheService = getImageCacheService();
    
    if (pageIndices && pageIndices.length > 0) {
      // Invalidate specific pages
      for (const pageIndex of pageIndices) {
        await cacheService.invalidate(storyId, pageIndex);
      }
    } else {
      // Invalidate all pages for story
      await cacheService.invalidate(storyId);
    }
    
    logger.info('Cache refreshed for story', {
      storyId,
      pageIndices: pageIndices ?? 'all',
    });
  } catch (error) {
    logger.warn('Cache refresh failed', {
      storyId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
