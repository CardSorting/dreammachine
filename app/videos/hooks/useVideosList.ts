'use client';

import { useState, useEffect, useCallback } from 'react';
import { getVideosAction, type VideoQueryOptions } from '@/app/actions/videos';
import type { Video } from '@/types';

export function useVideosList() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<VideoQueryOptions>({
    sortBy: 'newest',
    limit: 20,
    offset: 0,
  });

  const loadVideos = useCallback(async (options: VideoQueryOptions) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const { videos: videosData, error: videosError } = await getVideosAction(options);
      
      if (videosError) {
        setError(videosError);
        setVideos([]);
      } else {
        setVideos(videosData as Video[]);
        setError(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load videos');
      setVideos([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVideos(filters);
  }, [filters, loadVideos]);

  const updateFilters = useCallback((newFilters: Partial<VideoQueryOptions>) => {
    setFilters(prev => ({ ...prev, ...newFilters, offset: 0 })); // Reset offset when filters change
  }, []);

  const loadMore = useCallback(() => {
    setFilters(prev => ({
      ...prev,
      offset: (prev.offset || 0) + (prev.limit || 20),
    }));
  }, []);

  return {
    videos,
    isLoading,
    error,
    filters,
    updateFilters,
    loadMore,
    reload: () => loadVideos(filters),
  };
}
