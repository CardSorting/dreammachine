'use client';

import { useEffect, useRef } from 'react';
import type { RealtimePostgresChangesPayload, PostgrestError } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

interface UseRealtimeLikesOptions {
  storyId: string;
  onLikeChange?: (likeCount: number) => void;
  enabled?: boolean;
}

/**
 * Hook to subscribe to real-time like updates for a story
 */
export function useRealtimeLikes({
  storyId,
  onLikeChange,
  enabled = true,
}: UseRealtimeLikesOptions) {
  const supabase = createClient();
  const subscriptionRef = useRef<any>(null);

  useEffect(() => {
    if (!enabled || !storyId) return;

    // Subscribe to like changes for this story
    subscriptionRef.current = supabase
      .channel(`story-likes-${storyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'story_likes',
          filter: `story_id=eq.${storyId}`,
        },
        (payload: RealtimePostgresChangesPayload<Record<string, any>>) => {
          // Fetch updated like count from stories table
          supabase
            .from('stories')
            .select('like_count')
            .eq('id', storyId)
            .single()
            .then(({ data, error }: { data: { like_count: number } | null; error: PostgrestError | null }) => {
              if (!error && data && onLikeChange) {
                onLikeChange(data.like_count || 0);
              }
            });
        }
      )
      .subscribe();

    return () => {
      if (subscriptionRef.current) {
        supabase.removeChannel(subscriptionRef.current);
        subscriptionRef.current = null;
      }
    };
  }, [storyId, enabled, onLikeChange, supabase]);
}
