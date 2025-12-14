/**
 * Page Index Utilities
 * Unified utilities for finding active page indices based on time
 * Follows DRY principles and provides optimized caching
 */

export interface PageWithTime {
  startTime?: number;
}

/**
 * Optimized page index finder with intelligent caching
 * Uses binary search optimization and time-based caching for better performance
 */
export class PageIndexCache {
  private cache: { index: number; time: number } = { index: 0, time: -1 };
  private pages: Array<PageWithTime>;

  constructor(pages: Array<PageWithTime>) {
    this.pages = pages;
  }

  /**
   * Find the active page index for a given time
   * SMOOTHED: Uses tighter tolerance for precise page detection in high-velocity mode
   * Optimizes for sequential access patterns common in video rendering
   */
  findActivePage(timeInSeconds: number): number {
    // Use cached index if time hasn't changed significantly (reduced tolerance for precision)
    const cacheTolerance = 0.1; // Reduced from 0.5s for smoother transitions
    if (this.cache.time >= 0 && Math.abs(timeInSeconds - this.cache.time) < cacheTolerance) {
      return this.cache.index;
    }

    // Start search from cached index (optimization for forward playback)
    let left = Math.max(0, this.cache.index);
    let right = this.pages.length - 1;
    let result = this.cache.index;

    // SMOOTHED SEARCH: Tighter tolerance for precise page detection
    // Ensures smooth transitions even with fast page changes
    const transitionTolerance = 0.05; // Reduced from 0.1s for smoother flow
    
    // Optimized forward search from cached position
    for (let i = left; i < this.pages.length; i++) {
      const pageTime = this.pages[i].startTime || 0;
      if (pageTime <= timeInSeconds + transitionTolerance) {
        result = i;
      } else {
        break;
      }
    }

    this.cache = { index: result, time: timeInSeconds };
    return result;
  }

  /**
   * Reset cache (useful when seeking backwards or restarting)
   */
  reset(): void {
    this.cache = { index: 0, time: -1 };
  }

  /**
   * Get cached page index (for cases where cache might be stale but acceptable)
   */
  getCachedIndex(): number {
    return this.cache.index;
  }
}

/**
 * Find active page index without caching (for one-off lookups)
 * SMOOTHED: Uses tighter tolerance for precise detection in high-velocity mode
 * Useful for non-sequential access patterns
 */
export function findActivePageIndex(
  pages: Array<PageWithTime>,
  timeInSeconds: number,
  tolerance: number = 0.05 // Reduced from 0.1 for smoother transitions
): number {
  let activeIndex = 0;
  for (let i = 0; i < pages.length; i++) {
    const pageTime = pages[i].startTime || 0;
    if (pageTime <= timeInSeconds + tolerance) {
      activeIndex = i;
    } else {
      break;
    }
  }
  return activeIndex;
}

/**
 * Binary search implementation for page index (for very large page arrays)
 * More efficient than linear search for non-sequential access
 */
export function findActivePageIndexBinary(
  pages: Array<PageWithTime>,
  timeInSeconds: number
): number {
  let left = 0;
  let right = pages.length - 1;
  let result = 0;

  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    const pageTime = pages[mid].startTime || 0;

    if (pageTime <= timeInSeconds + 0.1) {
      result = mid;
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }

  return result;
}