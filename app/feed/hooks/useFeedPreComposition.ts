/**
 * useFeedPreComposition Hook
 * 
 * Custom hook for managing pre-composition of next page for infinite scroll optimization.
 * Automatically triggers pre-composition when user approaches the end of the feed.
 */

import { useEffect, useCallback, useRef } from 'react';
import type { FeedState, FeedPreCompositionOptions } from '../types';

// =============================================================================
// Hook Interface
// =============================================================================

export interface UseFeedPreCompositionReturn {
  checkAndPreCompose: (currentItemIndex: number, totalItems: number) => void;
}

// =============================================================================
// Hook Implementation
// =============================================================================

export function useFeedPreComposition(
  state: FeedState,
  preComposeNextPage: (options?: FeedPreCompositionOptions) => Promise<void>,
  options: FeedPreCompositionOptions = {}
): UseFeedPreCompositionReturn {
  const {
    enabled = true,
    triggerDistance = 3,
    compositionOptions,
  } = options;

  const lastPreComposeIndexRef = useRef<number>(-1);

  /**
   * Checks if user is close to end and triggers pre-composition
   */
  const checkAndPreCompose = useCallback(
    (currentItemIndex: number, totalItems: number) => {
      // Skip if disabled, no more pages, or already pre-composing
      if (
        !enabled ||
        !state.hasMore ||
        state.isPreComposing ||
        state.preComposedNextPage
      ) {
        return;
      }

      // Calculate distance from end
      const distanceFromEnd = totalItems - currentItemIndex - 1;

      // Trigger pre-composition when user is within trigger distance
      if (distanceFromEnd <= triggerDistance) {
        // Prevent duplicate triggers for the same position
        if (lastPreComposeIndexRef.current !== currentItemIndex) {
          lastPreComposeIndexRef.current = currentItemIndex;
          preComposeNextPage({ enabled: true, compositionOptions });
        }
      }
    },
    [
      enabled,
      triggerDistance,
      state.hasMore,
      state.isPreComposing,
      state.preComposedNextPage,
      preComposeNextPage,
      compositionOptions,
    ]
  );

  /**
   * Auto-trigger pre-composition when feed is loaded and has items
   */
  useEffect(() => {
    if (
      enabled &&
      state.hasMore &&
      !state.isLoading &&
      !state.isPreComposing &&
      !state.preComposedNextPage &&
      state.items.length > 0
    ) {
      // Pre-compose immediately if we have items and more are available
      const shouldPreCompose = state.items.length >= triggerDistance;
      
      if (shouldPreCompose) {
        preComposeNextPage({ enabled: true, compositionOptions });
      }
    }
  }, [
    enabled,
    state.hasMore,
    state.isLoading,
    state.isPreComposing,
    state.preComposedNextPage,
    state.items.length,
    triggerDistance,
    preComposeNextPage,
    compositionOptions,
  ]);

  return {
    checkAndPreCompose,
  };
}
