'use client';

import React, { useEffect, useState } from 'react';
import { LoadingState } from '@/components/LoadingState';
import { PublicStoryCard } from '@/components/PublicStoryCard';
import { getPublicStoriesAction } from '@/app/actions/stories';
import { getTrendingStoriesAction } from '@/app/actions/social';
import type { Story } from '@/types';
import { Button } from '@/components/Button';
import Link from 'next/link';

type SortOption = 'recent' | 'trending' | 'most-liked';

export default function GalleryPage() {
  const [stories, setStories] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const limit = 20;

  useEffect(() => {
    loadStories(0, true);
  }, [sortBy]);

  const loadStories = async (pageNum: number, reset: boolean = false) => {
    try {
      if (reset) {
        setIsLoading(true);
        setPage(0);
      }
      setError(null);
      const offset = pageNum * limit;
      
      let result;
      if (sortBy === 'trending') {
        result = await getTrendingStoriesAction(limit, offset);
      } else {
        result = await getPublicStoriesAction(limit, offset);
      }
      
      if (result.error) {
        setError(result.error);
      } else {
        const publicStories = result.stories || [];
        
        // Sort by most liked if needed
        let sortedStories = publicStories;
        if (sortBy === 'most-liked') {
          sortedStories = [...publicStories].sort((a, b) => {
            const aLikes = a.likeCount || 0;
            const bLikes = b.likeCount || 0;
            return bLikes - aLikes;
          });
        }
        
        if (reset || pageNum === 0) {
          setStories(sortedStories);
        } else {
          setStories((prev) => [...prev, ...sortedStories]);
        }
        setHasMore(publicStories.length === limit);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load stories');
    } finally {
      setIsLoading(false);
    }
  };

  const loadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    loadStories(nextPage);
  };

  if (isLoading && stories.length === 0) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Loading gallery..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="mb-8">
          <div className="text-center mb-6">
            <h1 className="text-4xl font-serif font-bold text-stone-800 mb-2">Discover Stories</h1>
            <p className="text-stone-600 text-lg">
              Explore creative visual storybooks shared by our community
            </p>
          </div>
          
          {/* Sort Options */}
          <div className="flex items-center justify-center gap-2 mb-4">
            <button
              onClick={() => setSortBy('recent')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                sortBy === 'recent'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-300'
              }`}
            >
              Recent
            </button>
            <button
              onClick={() => setSortBy('trending')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                sortBy === 'trending'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-300'
              }`}
            >
              Trending
            </button>
            <button
              onClick={() => setSortBy('most-liked')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                sortBy === 'most-liked'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-300'
              }`}
            >
              Most Liked
            </button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-center">
            {error}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && stories.length === 0 && !error && (
          <div className="bg-white rounded-xl shadow-sm border border-stone-200 p-12 text-center">
            <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-stone-800 mb-2">No stories yet</h3>
            <p className="text-stone-600 mb-6">
              Be the first to share your story with the community!
            </p>
            <Link href="/create">
              <Button>Create Your First Story</Button>
            </Link>
          </div>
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

