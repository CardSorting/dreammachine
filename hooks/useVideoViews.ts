import { useEffect, useRef } from 'react';
import { incrementVideoViewsAction } from '@/app/actions/videos';

/**
 * Hook to track video views
 * Increments view count when video is played (debounced)
 * 
 * @param storyId - Story ID
 * @param hasVideo - Whether story has a video
 * @param isPlaying - Whether video is currently playing
 * @param debounceMs - Debounce time in milliseconds (default: 3000)
 */
export function useVideoViews(
  storyId: string | undefined,
  hasVideo: boolean,
  isPlaying: boolean,
  debounceMs: number = 3000
) {
  const hasTrackedRef = useRef(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!storyId || !hasVideo || !isPlaying || hasTrackedRef.current) {
      return;
    }

    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Track view after debounce period
    timeoutRef.current = setTimeout(() => {
      incrementVideoViewsAction(storyId).catch((error) => {
        console.error('Error incrementing video views:', error);
      });
      hasTrackedRef.current = true;
    }, debounceMs);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [storyId, hasVideo, isPlaying, debounceMs]);

  // Reset tracking when story changes
  useEffect(() => {
    hasTrackedRef.current = false;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
  }, [storyId]);
}
