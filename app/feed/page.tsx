'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { VerticalFeed } from '@/components/feed/VerticalFeed';
import { LoadingState } from '@/components/LoadingState';
import { 
  getFeedStoriesAction, 
  getFollowingFeedAction, 
  getTrendingStoriesAction 
} from '@/app/actions/social';
import { hasLikedStoryAction, hasBookmarkedStoryAction } from '@/app/actions/social';
import { useAuth } from '@/hooks/useAuth';
import type { Story } from '@/types';

type FeedTab = 'foryou' | 'following' | 'trending';

export default function FeedPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<FeedTab>('foryou');
  const [stories, setStories] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);
  const limit = 10;
  const isLoadingRef = useRef(false);

  const loadStories = useCallback(async (pageNum: number, reset: boolean = false) => {
    // Prevent concurrent loads using ref
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;

    if (reset) {
      setIsLoading(true);
      setPage(0);
    } else {
      setIsLoadingMore(true);
    }

    try {
      let result;
      const offset = pageNum * limit;

      switch (activeTab) {
        case 'foryou':
          if (!user) {
            // If not logged in, show trending instead
            result = await getTrendingStoriesAction(limit, offset);
          } else {
            result = await getFeedStoriesAction(limit, offset);
          }
          break;
        case 'following':
          if (!user) {
            result = { stories: [], error: 'Please log in to see stories from users you follow' };
          } else {
            result = await getFollowingFeedAction(limit, offset);
          }
          break;
        case 'trending':
          result = await getTrendingStoriesAction(limit, offset);
          break;
      }

      if (result.error) {
        console.error('Failed to load stories:', result.error);
        setHasMore(false);
      } else {
        const loadedStories = result.stories || [];
        
        // Enrich stories with user interaction data
        const enrichedStories = await Promise.all(
          loadedStories.map(async (story: any) => {
            if (!user || !story.id) return story;

            const [likeResult, bookmarkResult] = await Promise.all([
              hasLikedStoryAction(story.id),
              hasBookmarkedStoryAction(story.id),
            ]);

            return {
              ...story,
              isLiked: likeResult.isLiked,
              isBookmarked: bookmarkResult.isBookmarked,
              pages: [], // Videos don't have pages
            };
          })
        );

        if (reset) {
          setStories(enrichedStories);
        } else {
          setStories((prev) => [...prev, ...enrichedStories]);
        }

        setHasMore(loadedStories.length === limit);
        setPage(pageNum);
      }
    } catch (error) {
      console.error('Failed to load stories:', error);
      setHasMore(false);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
      isLoadingRef.current = false;
    }
  }, [activeTab, user, limit]);

  useEffect(() => {
    if (!authLoading) {
      loadStories(0, true);
    }
  }, [activeTab, authLoading, loadStories]);

  const handleLoadMore = () => {
    if (hasMore && !isLoadingMore) {
      loadStories(page + 1, false);
    }
  };

  const handleTabChange = (tab: FeedTab) => {
    setActiveTab(tab);
    setStories([]);
    setPage(0);
    setHasMore(true);
  };

  if (authLoading || isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-stone-50">
        <LoadingState status="Loading feed..." />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-black">
      {/* Tab Navigation */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-black/80 backdrop-blur-sm border-b border-stone-800">
        <div className="max-w-2xl mx-auto flex items-center justify-around px-4">
          <button
            onClick={() => handleTabChange('foryou')}
            className={`
              py-4 px-6 text-sm font-semibold transition-colors relative
              ${activeTab === 'foryou'
                ? 'text-white'
                : 'text-stone-400 hover:text-stone-300'
              }
            `}
          >
            For You
            {activeTab === 'foryou' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white" />
            )}
          </button>
          <button
            onClick={() => handleTabChange('following')}
            className={`
              py-4 px-6 text-sm font-semibold transition-colors relative
              ${activeTab === 'following'
                ? 'text-white'
                : 'text-stone-400 hover:text-stone-300'
              }
            `}
          >
            Following
            {activeTab === 'following' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white" />
            )}
          </button>
          <button
            onClick={() => handleTabChange('trending')}
            className={`
              py-4 px-6 text-sm font-semibold transition-colors relative
              ${activeTab === 'trending'
                ? 'text-white'
                : 'text-stone-400 hover:text-stone-300'
              }
            `}
          >
            Trending
            {activeTab === 'trending' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white" />
            )}
          </button>
        </div>
      </div>

      {/* Feed Content */}
      <div className="pt-14 h-full">
        <VerticalFeed
          stories={stories}
          onLoadMore={handleLoadMore}
          hasMore={hasMore}
          isLoading={isLoadingMore}
          activeTab={activeTab}
          isAuthenticated={!!user}
          onStoryChange={(storyId) => {
            // Could track story views here
          }}
        />
      </div>
    </div>
  );
}
