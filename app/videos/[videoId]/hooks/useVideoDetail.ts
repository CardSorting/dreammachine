'use client';

import { useState, useEffect } from 'react';
import { getVideoByIdAction } from '@/app/actions/videos';
import type { Video } from '@/types';

export function useVideoDetail(videoId: string, allowPublic: boolean = false) {
  const [video, setVideo] = useState<Video | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadVideo() {
      setIsLoading(true);
      setError(null);
      
      try {
        const { video: videoData, error: videoError } = await getVideoByIdAction(videoId, allowPublic);
        
        if (videoError) {
          setError(videoError);
          setVideo(null);
        } else if (!videoData) {
          setError('Video not found');
          setVideo(null);
        } else {
          setVideo(videoData as Video);
          setError(null);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load video');
        setVideo(null);
      } finally {
        setIsLoading(false);
      }
    }

    if (videoId) {
      loadVideo();
    }
  }, [videoId, allowPublic]);

  return { video, isLoading, error };
}
