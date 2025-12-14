'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, usePathname } from '@/i18n/routing';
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

export default function FeedPageClient() {
  const { user, loading: authLoading } = useAuth();
  const pathname = usePathname();
  
  // Helper to check if pathname matches a route (accounting for locale prefix)
  const isActiveRoute = (route: string) => {
    return pathname === route || pathname.endsWith(route) || pathname.includes(route);
  };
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
      <div className="pt-14 pb-20 h-full">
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

      {/* Mobile Bottom Navigation */}
      <nav 
        className="fixed bottom-0 left-0 right-0 z-50 bg-black/95 backdrop-blur-lg border-t border-stone-800"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="max-w-2xl mx-auto px-2">
          <div className="flex items-center justify-around h-16">
            {/* Feed */}
            <Link
              href="/feed"
              className={`
                flex flex-col items-center justify-center flex-1 py-2 transition-colors relative
                ${isActiveRoute('/feed')
                  ? 'text-white'
                  : 'text-stone-500 hover:text-stone-300'
                }
              `}
            >
              <svg
                className="w-6 h-6 mb-1"
                fill={isActiveRoute('/feed') ? 'currentColor' : 'none'}
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                />
              </svg>
              <span className="text-xs font-medium">Feed</span>
              {isActiveRoute('/feed') && (
                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-white rounded-full" />
              )}
            </Link>

            {/* Create */}
            <Link
              href="/create"
              className={`
                flex flex-col items-center justify-center flex-1 py-2 transition-colors relative
                ${isActiveRoute('/create')
                  ? 'text-white'
                  : 'text-stone-500 hover:text-stone-300'
                }
              `}
            >
              <div
                className={`
                  w-12 h-12 rounded-full flex items-center justify-center mb-1 transition-colors
                  ${isActiveRoute('/create')
                    ? 'bg-white text-black'
                    : 'bg-stone-800 text-stone-400 hover:bg-stone-700'
                  }
                `}
              >
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2.5}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
              </div>
              <span className="text-xs font-medium">Create</span>
              {isActiveRoute('/create') && (
                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-white rounded-full" />
              )}
            </Link>

            {/* Bookmarks */}
            <Link
              href="/bookmarks"
              className={`
                flex flex-col items-center justify-center flex-1 py-2 transition-colors relative
                ${isActiveRoute('/bookmarks')
                  ? 'text-white'
                  : 'text-stone-500 hover:text-stone-300'
                }
              `}
            >
              <svg
                className="w-6 h-6 mb-1"
                fill={isActiveRoute('/bookmarks') ? 'currentColor' : 'none'}
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
                />
              </svg>
              <span className="text-xs font-medium">Saved</span>
              {isActiveRoute('/bookmarks') && (
                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-white rounded-full" />
              )}
            </Link>

            {/* Profile */}
            <Link
              href={user ? `/profile/${user.id}` : '/auth'}
              className={`
                flex flex-col items-center justify-center flex-1 py-2 transition-colors relative
                ${pathname?.includes('/profile')
                  ? 'text-white'
                  : 'text-stone-500 hover:text-stone-300'
                }
              `}
            >
              <svg
                className="w-6 h-6 mb-1"
                fill={pathname?.includes('/profile') ? 'currentColor' : 'none'}
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
              <span className="text-xs font-medium">Profile</span>
              {pathname?.includes('/profile') && (
                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-white rounded-full" />
              )}
            </Link>
          </div>
        </div>
      </nav>
    </div>
  );
}
