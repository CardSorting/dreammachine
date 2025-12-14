/**
 * useFeedData Hook
 * 
 * Custom hook for managing feed data fetching and state.
 * Provides atomic observability and separation of concerns.
 */

import { useState, useCallback, useRef } from 'react';
import { FeedDataService } from '../services/feedDataService';
import { FeedEnrichmentService } from '../services/feedEnrichmentService';
import { FeedCompositionService } from '../services/feedCompositionService';
import {
  createInitialFeedState,
  mergeFeedData,
  calculateOffset,
  hasMoreItems,
  filterValidStories,
  filterValidImages,
} from '../utils/feedUtils';
import type { FeedTab, FeedState, FeedLoadOptions, FeedLoadResult } from '../types';

// =============================================================================
// Hook Interface
// =============================================================================

export interface UseFeedDataReturn {
  state: FeedState;
  loadFeed: (options: FeedLoadOptions) => Promise<void>;
  resetFeed: () => void;
  refreshFeed: () => Promise<void>;
}

// =============================================================================
// Hook Implementation
// =============================================================================

export function useFeedData(
  activeTab: FeedTab,
  userId: string | null,
  limit: number = 10
): UseFeedDataReturn {
  const [state, setState] = useState<FeedState>(createInitialFeedState());
  const isLoadingRef = useRef(false);

  /**
   * Loads feed data for the current tab
   */
  const loadFeed = useCallback(
    async (options: FeedLoadOptions) => {
      const { page, reset = false } = options;

      // Prevent concurrent loads
      if (isLoadingRef.current) {
        return;
      }

      isLoadingRef.current = true;

      // Update loading state
      setState((prev) => ({
        ...prev,
        isLoading: reset,
        isLoadingMore: !reset,
        error: null,
      }));

      try {
        const offset = calculateOffset(page, limit);

        // Fetch feed data
        const feedData = await FeedDataService.fetchFeedData(
          activeTab,
          userId,
          limit,
          offset
        );

        // Filter invalid items
        const validStories = filterValidStories(feedData.stories);
        const validImages = filterValidImages(feedData.images);

        // Enrich stories with user interaction data
        const enrichedStories = await FeedEnrichmentService.enrichStories(
          validStories,
          userId
        );

        // Compose unified feed items with intelligent mixing
        const compositionOptions = options.compositionOptions || {};
        const unifiedItems = FeedCompositionService.composeFeedItems(
          enrichedStories,
          validImages,
          compositionOptions
        );

        // Determine if there are more items
        const hasMore = hasMoreItems(
          unifiedItems.length,
          limit
        );

        // Create result with unified items
        const result: FeedLoadResult = {
          items: unifiedItems,
          stories: enrichedStories,
          images: validImages,
          hasMore,
          error: feedData.error,
        };

        // Merge with existing state
        setState((prev) => {
          const merged = mergeFeedData(prev, result, reset);
          return {
            ...prev,
            ...merged,
            page,
            isLoading: false,
            isLoadingMore: false,
          };
        });
      } catch (error) {
        console.error('[useFeedData] Error loading feed:', error);
        setState((prev) => ({
          ...prev,
          error: error instanceof Error ? error.message : 'Failed to load feed',
          isLoading: false,
          isLoadingMore: false,
          hasMore: false,
        }));
      } finally {
        isLoadingRef.current = false;
      }
    },
    [activeTab, userId, limit]
  );

  /**
   * Resets feed state
   */
  const resetFeed = useCallback(() => {
    setState(createInitialFeedState());
  }, []);

  /**
   * Refreshes feed by reloading from page 0
   */
  const refreshFeed = useCallback(async () => {
    await loadFeed({ page: 0, limit, reset: true });
  }, [loadFeed, limit]);

  return {
    state,
    loadFeed,
    resetFeed,
    refreshFeed,
  };
}
