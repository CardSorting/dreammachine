'use client';

import React, { useState, useEffect } from 'react';
import { ProgressDisplay } from '@/components/ui/ProgressDisplay';
import { PublicStoryCard } from '@/components/PublicStoryCard';
import { getBookmarkedStoriesAction } from '@/app/actions/social';
import { useAuth } from '@/hooks/useAuth';
import type { Story } from '@/types';
import Link from 'next/link';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';

export default function BookmarksPageClient() {
  const { user, loading: authLoading } = useAuth();
  const [stories, setStories] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const limit = 20;

  useEffect(() => {
    if (!authLoading) {
      if (user) {
        loadBookmarks(0);
      } else {
        setIsLoading(false);
      }
    }
  }, [user, authLoading]);

  const loadBookmarks = async (pageNum: number) => {
    if (!user) return;

    try {
      setIsLoading(true);
      setError(null);
      const offset = pageNum * limit;
      const { stories: bookmarkedStories, error: storiesError } = await getBookmarkedStoriesAction(limit, offset);
      
      if (storiesError) {
        setError(storiesError);
      } else {
        // Transform bookmarked stories to Story format
        const transformedStories = (bookmarkedStories || []).map((bookmark: any) => {
          const story = bookmark.story || bookmark;
          return {
            ...story,
            id: story.id,
            title: story.title,
            pages: [], // Videos don't have pages
            isPublic: story.is_public,
            viewCount: story.view_count,
            likeCount: story.like_count,
            commentCount: story.comment_count,
            bookmarkCount: story.bookmark_count,
            creatorName: story.creator_name || story.profiles?.full_name,
            creatorAvatar: story.creator_avatar || story.profiles?.avatar_url,
            userId: story.user_id,
            styleId: story.style_id,
            isBookmarked: true,
          } as Story;
        });

        if (pageNum === 0) {
          setStories(transformedStories);
        } else {
          setStories((prev) => [...prev, ...transformedStories]);
        }
        setHasMore(transformedStories.length === limit);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load bookmarks');
    } finally {
      setIsLoading(false);
    }
  };

  const loadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    loadBookmarks(nextPage);
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <ProgressDisplay status="Loading bookmarks..." variant="spinner" size="lg" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8 bg-white rounded-2xl shadow-xl border border-stone-200">
          <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-stone-800 mb-2">Sign In Required</h3>
          <p className="text-stone-600 mb-6">
            Please sign in to view your bookmarked stories.
          </p>
          <Link href="/">
            <Button>Go to Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-serif font-bold text-stone-800 mb-2">Bookmarked Stories</h1>
          <p className="text-stone-600 text-lg">
            Stories you've saved for later
          </p>
        </div>

        {/* Error State */}
        {error && (
          <div className="mb-6">
            <ErrorState
              title="Error Loading Bookmarks"
              message={error}
            />
          </div>
        )}

        {/* Empty State */}
        {!isLoading && stories.length === 0 && !error && (
          <EmptyState
            icon={
              <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                </svg>
              </div>
            }
            title="No bookmarks yet"
            description="Start exploring stories and bookmark your favorites!"
            action={{
              label: 'Explore Stories',
              href: '/feed',
            }}
          />
        )}

        {/* Stories Grid */}
        {stories.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              {stories.map((story) => (
                <PublicStoryCard key={story.id} story={story} />
              ))}
            </div>

            {/* Load More */}
            {hasMore && (
              <div className="text-center">
                <Button
                  variant="outline"
                  onClick={loadMore}
                  isLoading={isLoading}
                  disabled={isLoading}
                >
                  Load More Stories
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
