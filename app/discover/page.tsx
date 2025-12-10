'use client';

import React, { useEffect, useState } from 'react';
import { DiscoverGrid } from '@/components/discover/DiscoverGrid';
import { LoadingState } from '@/components/LoadingState';
import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ui';
import { getDiscoverSlidesAction } from '@/app/actions/discover';
import type { DiscoverSlide } from '@/types';

type SortOption = 'trending' | 'recent' | 'popular';

export default function DiscoverPage() {
  const [slides, setSlides] = useState<DiscoverSlide[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [sortBy, setSortBy] = useState<SortOption>('trending');
  const limit = 24; // Instagram-style: multiples of 3-4 for grid

  useEffect(() => {
    loadSlides(0, true);
  }, [sortBy]);

  const loadSlides = async (pageNum: number, reset: boolean = false) => {
    if (isLoading || isLoadingMore) return;

    if (reset) {
      setIsLoading(true);
      setPage(0);
      setSlides([]);
    } else {
      setIsLoadingMore(true);
    }

    setError(null);

    try {
      const offset = pageNum * limit;
      const result = await getDiscoverSlidesAction({
        limit,
        offset,
        sortBy,
      });

      if (result.error) {
        setError(result.error);
        setHasMore(false);
      } else {
        const loadedSlides = result.slides || [];

        if (reset || pageNum === 0) {
          setSlides(loadedSlides);
        } else {
          setSlides((prev) => [...prev, ...loadedSlides]);
        }

        setHasMore(loadedSlides.length === limit);
        setPage(pageNum);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load slides');
      setHasMore(false);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  const handleLoadMore = () => {
    if (hasMore && !isLoadingMore) {
      loadSlides(page + 1, false);
    }
  };

  const handleSortChange = (newSort: SortOption) => {
    if (newSort !== sortBy) {
      setSortBy(newSort);
    }
  };

  if (isLoading && slides.length === 0) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Loading discover feed..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="text-center mb-6">
            <h1 className="text-4xl font-serif font-bold text-stone-800 mb-2">Discover</h1>
            <p className="text-stone-600 text-lg">
              Explore individual slides from storybooks shared by our community
            </p>
          </div>

          {/* Sort Options */}
          <div className="flex items-center justify-center gap-2 mb-4">
            <button
              onClick={() => handleSortChange('trending')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                sortBy === 'trending'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-300'
              }`}
            >
              Trending
            </button>
            <button
              onClick={() => handleSortChange('recent')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                sortBy === 'recent'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-300'
              }`}
            >
              Recent
            </button>
            <button
              onClick={() => handleSortChange('popular')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                sortBy === 'popular'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-300'
              }`}
            >
              Most Popular
            </button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="mb-6">
            <ErrorState
              title="Error Loading Content"
              message={error}
            />
          </div>
        )}

        {/* Grid */}
        <DiscoverGrid slides={slides} isLoading={isLoading} />

        {/* Load More */}
        {hasMore && !error && (
          <div className="text-center mt-8">
            <Button
              variant="outline"
              onClick={handleLoadMore}
              isLoading={isLoadingMore}
              disabled={isLoadingMore}
            >
              Load More
            </Button>
          </div>
        )}

        {/* End of Feed */}
        {!hasMore && slides.length > 0 && !error && (
          <div className="text-center mt-8 py-8">
            <p className="text-stone-600 text-lg mb-2">You're all caught up!</p>
            <p className="text-stone-500">Check back later for new slides.</p>
          </div>
        )}
      </div>
    </div>
  );
}
