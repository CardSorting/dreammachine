'use client';

import { useEffect, useRef } from 'react';
import type { PostgrestError } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

interface UseRealtimeFollowsOptions {
  userId: string;
  onFollowerCountChange?: (followerCount: number) => void;
  onFollowingCountChange?: (followingCount: number) => void;
  enabled?: boolean;
}

/**
 * Hook to subscribe to real-time follow updates for a user
 */
export function useRealtimeFollows({
  userId,
  onFollowerCountChange,
  onFollowingCountChange,
  enabled = true,
}: UseRealtimeFollowsOptions) {
  const supabase = createClient();
  const subscriptionRef = useRef<any>(null);

  useEffect(() => {
    if (!enabled || !userId) return;

    // Subscribe to follow changes for this user
    subscriptionRef.current = supabase
      .channel(`user-follows-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_follows',
          filter: `following_id=eq.${userId}`,
        },
        () => {
          // Fetch updated follower count
          if (onFollowerCountChange) {
            supabase
              .from('profiles')
              .select('follower_count')
              .eq('id', userId)
              .single()
              .then(({ data, error }: { data: { follower_count: number } | null; error: PostgrestError | null }) => {
                if (!error && data) {
                  onFollowerCountChange(data.follower_count || 0);
                }
              });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_follows',
          filter: `follower_id=eq.${userId}`,
        },
        () => {
          // Fetch updated following count
          if (onFollowingCountChange) {
            supabase
              .from('profiles')
              .select('following_count')
              .eq('id', userId)
              .single()
              .then(({ data, error }: { data: { following_count: number } | null; error: PostgrestError | null }) => {
                if (!error && data) {
                  onFollowingCountChange(data.following_count || 0);
                }
              });
          }
        }
      )
      .subscribe();

    return () => {
      if (subscriptionRef.current) {
        supabase.removeChannel(subscriptionRef.current);
        subscriptionRef.current = null;
      }
    };
  }, [userId, enabled, onFollowerCountChange, onFollowingCountChange, supabase]);
}
