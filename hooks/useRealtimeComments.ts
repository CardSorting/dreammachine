'use client';

import { useEffect, useRef } from 'react';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import type { StoryComment } from '@/types';

interface UseRealtimeCommentsOptions {
  storyId: string;
  onCommentAdded?: (comment: StoryComment) => void;
  onCommentDeleted?: (commentId: string) => void;
  enabled?: boolean;
}

/**
 * Hook to subscribe to real-time comment updates for a story
 */
export function useRealtimeComments({
  storyId,
  onCommentAdded,
  onCommentDeleted,
  enabled = true,
}: UseRealtimeCommentsOptions) {
  const supabase = createClient();
  const subscriptionRef = useRef<any>(null);

  useEffect(() => {
    if (!enabled || !storyId) return;

    // Subscribe to comment changes for this story
    subscriptionRef.current = supabase
      .channel(`story-comments-${storyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'story_comments',
          filter: `story_id=eq.${storyId}`,
        },
        async (payload: RealtimePostgresChangesPayload<Record<string, any>>) => {
          if (payload.eventType === 'INSERT' && onCommentAdded) {
            // Fetch the full comment with user info
            const { data: comment, error } = await supabase
              .from('story_comments')
              .select(`
                *,
                profiles!story_comments_user_id_fkey (
                  id,
                  full_name,
                  username,
                  avatar_url
                )
              `)
              .eq('id', payload.new.id)
              .single();

            if (!error && comment) {
              onCommentAdded({
                id: comment.id,
                storyId: comment.story_id,
                userId: comment.user_id,
                content: comment.content,
                parentId: comment.parent_id,
                createdAt: comment.created_at,
                updatedAt: comment.updated_at,
                user: comment.profiles ? {
                  id: comment.profiles.id,
                  fullName: comment.profiles.full_name,
                  username: comment.profiles.username,
                  avatarUrl: comment.profiles.avatar_url,
                } : undefined,
              } as StoryComment);
            }
          } else if (payload.eventType === 'DELETE' && onCommentDeleted) {
            onCommentDeleted(payload.old.id);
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
  }, [storyId, enabled, onCommentAdded, onCommentDeleted, supabase]);
}
