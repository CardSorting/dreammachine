/**
 * Feed Module Utilities
 *
 * Utility functions for feed operations including scoring,
 * deduplication, and sorting algorithms.
 */

import { TRENDING_SCORE_CONFIG, FEED_DEFAULTS } from '../constants';
import type { FeedOptions, FeedStory, FeedImagePost } from '../types';

// =============================================================================
// Trending Score Calculation
// =============================================================================

/**
 * Calculates trending score for content based on engagement metrics
 *
 * Formula:
 * - Views contribute VIEW_WEIGHT points each
 * - Likes contribute LIKE_WEIGHT points each
 * - Recency bonus: RECENCY_BONUS_BASE points that decay over RECENCY_DECAY_HOURS
 *
 * @param viewCount - Number of views
 * @param likeCount - Number of likes
 * @param createdAt - Creation timestamp
 * @returns Calculated trending score
 */
export function calculateTrendingScore(
  viewCount: number = 0,
  likeCount: number = 0,
  createdAt: string | Date
): number {
  const now = Date.now();
  const createdTime = new Date(createdAt).getTime();
  const ageHours = Math.max(
    TRENDING_SCORE_CONFIG.MIN_AGE_HOURS,
    (now - createdTime) / (1000 * 60 * 60)
  );

  const viewScore = viewCount * TRENDING_SCORE_CONFIG.VIEW_WEIGHT;
  const likeScore = likeCount * TRENDING_SCORE_CONFIG.LIKE_WEIGHT;
  const recencyBonus = Math.max(
    0,
    TRENDING_SCORE_CONFIG.RECENCY_BONUS_BASE -
      (ageHours / TRENDING_SCORE_CONFIG.RECENCY_DECAY_HOURS) *
        TRENDING_SCORE_CONFIG.RECENCY_BONUS_BASE
  );

  return viewScore + likeScore + recencyBonus;
}

// =============================================================================
// Pagination Helpers
// =============================================================================

/**
 * Normalizes feed options with defaults
 *
 * @param options - Partial feed options
 * @returns Complete feed options with defaults applied
 */
export function normalizeFeedOptions(options: FeedOptions = {}): Required<FeedOptions> {
  return {
    limit: options.limit ?? FEED_DEFAULTS.LIMIT,
    offset: options.offset ?? FEED_DEFAULTS.OFFSET,
  };
}

/**
 * Calculates range for Supabase queries
 *
 * @param offset - Starting offset
 * @param limit - Number of items
 * @param multiplier - Optional multiplier for over-fetching
 * @returns Tuple of [start, end] for range query
 */
export function calculateQueryRange(
  offset: number,
  limit: number,
  multiplier: number = 1
): [number, number] {
  return [offset, offset + limit * multiplier - 1];
}

// =============================================================================
// Deduplication
// =============================================================================

/**
 * Creates a deduplication tracker for feed items
 *
 * @returns Object with methods for tracking and checking duplicates
 */
export function createDeduplicator<T extends string>() {
  const seen = new Set<T>();

  return {
    /**
     * Checks if an ID has been seen and marks it if not
     * @returns true if this is a new item, false if duplicate
     */
    tryAdd(id: T): boolean {
      if (seen.has(id)) {
        return false;
      }
      seen.add(id);
      return true;
    },

    /**
     * Checks if an ID has already been seen
     */
    has(id: T): boolean {
      return seen.has(id);
    },

    /**
     * Adds an ID to the seen set
     */
    add(id: T): void {
      seen.add(id);
    },

    /**
     * Gets the current count of unique items
     */
    get size(): number {
      return seen.size;
    },
  };
}

// =============================================================================
// Sorting
// =============================================================================

/**
 * Sorts feed items by trending score (descending)
 *
 * @param items - Array of items with trending_score
 * @returns Sorted array
 */
export function sortByTrendingScore<T extends { trending_score?: number }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => (b.trending_score ?? 0) - (a.trending_score ?? 0));
}

/**
 * Sorts feed items by creation date (newest first)
 *
 * @param items - Array of items with date field
 * @returns Sorted array
 */
export function sortByCreationDate<T extends { created_at?: string; createdAt?: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const aDate = new Date(a.createdAt ?? a.created_at ?? 0).getTime();
    const bDate = new Date(b.createdAt ?? b.created_at ?? 0).getTime();
    return bDate - aDate;
  });
}

// =============================================================================
// Feed Building Helpers
// =============================================================================

/**
 * Adds items to feed with deduplication and limit checking
 *
 * @param feed - Target feed array
 * @param items - Items to add
 * @param deduplicator - Deduplication tracker
 * @param limit - Maximum feed size
 * @param getKey - Function to get unique key for each item
 */
export function addToFeedWithDedup<T extends { id: string }>(
  feed: T[],
  items: T[],
  deduplicator: ReturnType<typeof createDeduplicator<string>>,
  limit: number,
  getKey: (item: T) => string = (item) => item.id
): void {
  for (const item of items) {
    if (feed.length >= limit) break;

    const key = getKey(item);
    if (deduplicator.tryAdd(key)) {
      feed.push(item);
    }
  }
}

/**
 * Gets the date from a feed item (handles both naming conventions)
 *
 * @param item - Feed story or image post
 * @returns Date string
 */
export function getFeedItemDate(item: FeedStory | FeedImagePost): string {
  if ('createdAt' in item && item.createdAt) {
    return item.createdAt;
  }
  if ('created_at' in item && item.created_at) {
    return item.created_at;
  }
  return new Date().toISOString();
}

// =============================================================================
// Error Handling
// =============================================================================

/**
 * Checks if an error indicates a missing RPC function
 *
 * @param error - Error object
 * @returns true if this is a function-not-found error
 */
export function isRpcNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  const err = error as { code?: string; message?: string };
  return (
    err.code === 'PGRST202' ||
    (typeof err.message === 'string' && err.message.includes('function'))
  );
}
