'use client';

import { useEffect, useRef } from 'react';

/**
 * NOTE: Realtime functionality needs to be re-implemented
 * Neon doesn't have built-in realtime like Supabase.
 * Currently uses polling as a temporary solution.
 */

interface UseRealtimeFollowsOptions {
  userId: string;
  onFollowerCountChange?: (followerCount: number) => void;
  onFollowingCountChange?: (followingCount: number) => void;
  enabled?: boolean;
}

/**
 * Hook to subscribe to real-time follow updates for a user
 * Currently uses polling as a temporary solution
 */
export function useRealtimeFollows({
  userId,
  onFollowerCountChange,
  onFollowingCountChange,
  enabled = true,
}: UseRealtimeFollowsOptions) {
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastFollowerCountRef = useRef<number | null>(null);
  const lastFollowingCountRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled || !userId) return;

    // Poll for follower/following count updates every 5 seconds
    const pollFollowCounts = async () => {
      try {
        const response = await fetch(`/api/profiles/${userId}`);
        if (response.ok) {
          const data = await response.json();
          const followerCount = data.followerCount || 0;
          const followingCount = data.followingCount || 0;
          
          if (followerCount !== lastFollowerCountRef.current) {
            lastFollowerCountRef.current = followerCount;
            onFollowerCountChange?.(followerCount);
          }
          
          if (followingCount !== lastFollowingCountRef.current) {
            lastFollowingCountRef.current = followingCount;
            onFollowingCountChange?.(followingCount);
          }
        }
      } catch (error) {
        console.error('Error polling follow counts:', error);
      }
    };

    // Poll every 5 seconds
    pollIntervalRef.current = setInterval(pollFollowCounts, 5000);
    pollFollowCounts(); // Initial poll

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [userId, enabled, onFollowerCountChange, onFollowingCountChange]);
}
