/**
 * useFeedPagination Hook
 * 
 * Custom hook for managing feed pagination logic.
 * Separates pagination concerns from data fetching.
 */

import { useCallback } from 'react';
import type { FeedState } from '../types';

// =============================================================================
// Hook Interface
// =============================================================================

export interface UseFeedPaginationReturn {
  canLoadMore: boolean;
  loadMore: () => void;
  resetPagination: () => void;
}

// =============================================================================
// Hook Implementation
// =============================================================================

export function useFeedPagination(
  state: FeedState,
  onLoadMore: (page: number) => void
): UseFeedPaginationReturn {
  /**
   * Determines if more items can be loaded
   */
  const canLoadMore = state.hasMore && !state.isLoadingMore && !state.isLoading;

  /**
   * Loads the next page
   */
  const loadMore = useCallback(() => {
    if (canLoadMore) {
      onLoadMore(state.page + 1);
    }
  }, [canLoadMore, state.page, onLoadMore]);

  /**
   * Resets pagination state
   */
  const resetPagination = useCallback(() => {
    // Pagination reset is handled by the parent component
    // This is a placeholder for future pagination-specific logic
  }, []);

  return {
    canLoadMore,
    loadMore,
    resetPagination,
  };
}
