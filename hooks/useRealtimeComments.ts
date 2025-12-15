'use client';

import { useEffect, useRef } from 'react';
import type { StoryComment } from '@/types';

/**
 * NOTE: Realtime functionality needs to be re-implemented
 * Neon doesn't have built-in realtime like Supabase.
 * Options:
 * - Use polling (simplest - implemented below)
 * - Use WebSockets
 * - Use a realtime service (Pusher, Ably, etc.)
 */

interface UseRealtimeCommentsOptions {
  storyId: string;
  onCommentAdded?: (comment: StoryComment) => void;
  onCommentDeleted?: (commentId: string) => void;
  enabled?: boolean;
}

/**
 * Hook to subscribe to real-time comment updates for a story
 * Currently uses polling as a temporary solution
 */
export function useRealtimeComments({
  storyId,
  onCommentAdded,
  onCommentDeleted,
  enabled = true,
}: UseRealtimeCommentsOptions) {
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastCommentIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !storyId) return;

    // Poll for new comments every 5 seconds
    const pollComments = async () => {
      try {
        const response = await fetch(`/api/comments?storyId=${storyId}&limit=1&orderBy=created_at&orderDirection=desc`);
        if (response.ok) {
          const data = await response.json();
          if (data.comments && data.comments.length > 0) {
            const latestComment = data.comments[0];
            if (latestComment.id !== lastCommentIdRef.current) {
              lastCommentIdRef.current = latestComment.id;
              onCommentAdded?.(latestComment);
            }
          }
        }
      } catch (error) {
        console.error('Error polling comments:', error);
      }
    };

    // Poll every 5 seconds
    pollIntervalRef.current = setInterval(pollComments, 5000);
    pollComments(); // Initial poll

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [enabled, storyId, onCommentAdded]);
}
