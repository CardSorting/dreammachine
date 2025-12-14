'use client';

/**
 * FeedPageClient Component
 * 
 * Refactored feed page with separation of concerns:
 * - Data fetching: useFeedData hook
 * - Pagination: useFeedPagination hook
 * - UI components: TabNavigation, BottomNavigation
 * - Services: FeedDataService, FeedEnrichmentService
 */

import React, { useState, useEffect, useCallback } from 'react';
import { VerticalFeed } from '@/components/feed/VerticalFeed';
import { ProgressDisplay } from '@/components/ui/ProgressDisplay';
import { useAuth } from '@/hooks/useAuth';
import {
  useFeedData,
  useFeedPagination,
  useFeedPreComposition,
} from './hooks';
import { TabNavigation, BottomNavigation } from './components';
import { resetFeedState } from './utils';
import type { FeedTab } from './types';

const FEED_LIMIT = 10;

export default function FeedPageClient() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<FeedTab>('foryou');
  
  // Feed data management hook
  const { state, loadFeed, resetFeed, preComposeNextPage } = useFeedData(
    activeTab,
    user?.id || null,
    FEED_LIMIT
  );

  // Pre-composition hook for infinite scroll optimization
  const { checkAndPreCompose } = useFeedPreComposition(state, preComposeNextPage, {
    enabled: true,
    triggerDistance: 3, // Pre-compose when 3 items from end
  });

  // Pagination hook
  const { canLoadMore, loadMore } = useFeedPagination(state, (page) => {
    // Use pre-composed items if available for instant loading
    loadFeed({
      page,
      limit: FEED_LIMIT,
      reset: false,
      usePreComposed: true,
    });
  });

  // Load feed when tab or auth state changes
  useEffect(() => {
    if (!authLoading) {
      loadFeed({ page: 0, limit: FEED_LIMIT, reset: true });
    }
  }, [activeTab, authLoading, loadFeed]);

  // Handle tab change
  const handleTabChange = useCallback((tab: FeedTab) => {
    setActiveTab(tab);
    resetFeed();
    loadFeed({ page: 0, limit: FEED_LIMIT, reset: true });
  }, [resetFeed, loadFeed]);

  // Handle load more
  const handleLoadMore = useCallback(() => {
    if (canLoadMore) {
      loadMore();
    }
  }, [canLoadMore, loadMore]);

  // Loading state
  if (authLoading || state.isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-stone-50">
        <ProgressDisplay status="Loading feed..." variant="spinner" size="lg" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-black">
      {/* Tab Navigation */}
      <TabNavigation activeTab={activeTab} onTabChange={handleTabChange} />

      {/* Feed Content */}
      <div className="pt-14 pb-20 h-full">
        <VerticalFeed
          items={state.items}
          stories={state.stories}
          images={state.images}
          onLoadMore={handleLoadMore}
          hasMore={state.hasMore}
          isLoading={state.isLoadingMore}
          activeTab={activeTab}
          isAuthenticated={!!user}
          onStoryChange={(storyId) => {
            // Could track story views here
          }}
          onItemView={(itemIndex, totalItems) => {
            // Trigger pre-composition check when user views items
            checkAndPreCompose(itemIndex, totalItems);
          }}
        />
      </div>

      {/* Bottom Navigation */}
      <BottomNavigation userId={user?.id || null} />
    </div>
  );
}
