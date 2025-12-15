'use client';

import { useEffect, useRef } from 'react';

/**
 * NOTE: Realtime functionality needs to be re-implemented
 * Neon doesn't have built-in realtime like Supabase.
 * Currently uses polling as a temporary solution.
 */

interface UseRealtimeLikesOptions {
  storyId: string;
  onLikeChange?: (likeCount: number) => void;
  enabled?: boolean;
}

/**
 * Hook to subscribe to real-time like updates for a story
 * Currently uses polling as a temporary solution
 */
export function useRealtimeLikes({
  storyId,
  onLikeChange,
  enabled = true,
}: UseRealtimeLikesOptions) {
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastLikeCountRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled || !storyId) return;

    // Poll for like count updates every 5 seconds
    const pollLikeCount = async () => {
      try {
        const response = await fetch(`/api/stories/${storyId}/likes/count`);
        if (response.ok) {
          const data = await response.json();
          const likeCount = data.likeCount || 0;
          if (likeCount !== lastLikeCountRef.current) {
            lastLikeCountRef.current = likeCount;
            onLikeChange?.(likeCount);
          }
        }
      } catch (error) {
        console.error('Error polling like count:', error);
      }
    };

    // Poll every 5 seconds
    pollIntervalRef.current = setInterval(pollLikeCount, 5000);
    pollLikeCount(); // Initial poll

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [storyId, enabled, onLikeChange]);
}
