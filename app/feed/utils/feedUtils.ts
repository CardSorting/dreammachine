/**
 * Feed Utilities
 * 
 * Utility functions for feed operations following DRY principles.
 */

import type { Story } from '@/types';
import type { FeedImagePost } from '@/lib/supabase/server/queries/feed';
import type { FeedState, FeedLoadResult, UnifiedFeedItem } from '../types';

// =============================================================================
// State Management Utilities
// =============================================================================

/**
 * Creates initial feed state
 */
export function createInitialFeedState(): FeedState {
  return {
    items: [],
    stories: [],
    images: [],
    isLoading: true,
    isLoadingMore: false,
    hasMore: true,
    page: 0,
    error: null,
    preComposedNextPage: undefined,
    isPreComposing: false,
  };
}

/**
 * Resets feed state to initial values
 */
export function resetFeedState(): Partial<FeedState> {
  return {
    items: [],
    stories: [],
    images: [],
    page: 0,
    hasMore: true,
    error: null,
  };
}

// =============================================================================
// Data Merging Utilities
// =============================================================================

/**
 * Merges new feed data with existing state
 */
export function mergeFeedData(
  currentState: FeedState,
  newData: FeedLoadResult,
  reset: boolean
): Partial<FeedState> {
  if (reset) {
    return {
      items: newData.items,
      stories: newData.stories,
      images: newData.images,
      hasMore: newData.hasMore,
      error: newData.error,
    };
  }

  return {
    items: [...currentState.items, ...newData.items],
    stories: [...currentState.stories, ...newData.stories],
    images: [...currentState.images, ...newData.images],
    hasMore: newData.hasMore,
    error: newData.error,
  };
}

// =============================================================================
// Validation Utilities
// =============================================================================

/**
 * Validates if a story has required fields
 */
export function isValidStory(story: Story): boolean {
  return !!(story.id && story.title);
}

/**
 * Validates if an image post has required fields
 */
export function isValidImagePost(image: FeedImagePost): boolean {
  return !!(image.id && image.imageUrl);
}

/**
 * Filters out invalid stories
 */
export function filterValidStories(stories: Story[]): Story[] {
  return stories.filter(isValidStory);
}

/**
 * Filters out invalid image posts
 */
export function filterValidImages(images: FeedImagePost[]): FeedImagePost[] {
  return images.filter(isValidImagePost);
}

// =============================================================================
// Pagination Utilities
// =============================================================================

/**
 * Calculates offset from page number and limit
 */
export function calculateOffset(page: number, limit: number): number {
  return page * limit;
}

/**
 * Determines if there are more items based on result count
 */
export function hasMoreItems(loadedCount: number, limit: number): boolean {
  return loadedCount === limit;
}
