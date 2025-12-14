'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useRouter } from '@/i18n/routing';
import { VerticalFeed } from '@/components/feed/VerticalFeed';
import { LoadingState } from '@/components/LoadingState';
import { getStoriesByHashtagAction, getHashtagInfoAction } from '@/app/actions/hashtags';
import { hasLikedStoryAction, hasBookmarkedStoryAction } from '@/app/actions/social';
import { useAuth } from '@/hooks/useAuth';
import type { Story } from '@/types';
import { Link } from '@/i18n/routing';
import { formatHashtag } from '@/utils/hashtagUtils';

export default function HashtagPageClient() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const hashtagName = params.tag as string;
  
  const [stories, setStories] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);
  const [hashtagInfo, setHashtagInfo] = useState<{ name: string; usageCount: number } | null>(null);
  const limit = 10;

  useEffect(() => {
    if (hashtagName && !authLoading) {
      loadHashtagInfo();
      loadStories(0, true);
    }
  }, [hashtagName, authLoading]);

  const loadHashtagInfo = async () => {
    const { hashtag, error } = await getHashtagInfoAction(hashtagName);
    if (!error && hashtag) {
      setHashtagInfo(hashtag);
    }
  };

  const loadStories = async (pageNum: number, reset: boolean = false) => {
    if (isLoading || isLoadingMore) return;

    if (reset) {
      setIsLoading(true);
      setPage(0);
    } else {
      setIsLoadingMore(true);
    }

    try {
      const offset = pageNum * limit;
      const result = await getStoriesByHashtagAction(hashtagName, limit, offset);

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
    }
  };

  const handleLoadMore = () => {
    if (hasMore && !isLoadingMore) {
      loadStories(page + 1, false);
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-black">
        <LoadingState status="Loading hashtag..." />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-black">
      {/* Header */}
      <div className="flex-shrink-0 bg-black/80 backdrop-blur-sm border-b border-white/10 z-30">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
            aria-label="Go back"
          >
            <svg
              className="w-6 h-6 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
          
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-white">
              {formatHashtag(hashtagName)}
            </h1>
            {hashtagInfo && (
              <p className="text-sm text-white/60">
                {hashtagInfo.usageCount} {hashtagInfo.usageCount === 1 ? 'video' : 'videos'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Feed */}
      <div className="flex-1 overflow-hidden">
        {stories.length === 0 && !isLoading ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center text-white">
              <p className="text-lg mb-2">No videos found</p>
              <p className="text-white/60">No videos have been tagged with {formatHashtag(hashtagName)} yet.</p>
            </div>
          </div>
        ) : (
          <VerticalFeed
            stories={stories}
            onLoadMore={handleLoadMore}
            hasMore={hasMore}
            isLoading={isLoadingMore}
          />
        )}
      </div>
    </div>
  );
}
