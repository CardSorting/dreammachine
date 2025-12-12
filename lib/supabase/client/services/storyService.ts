'use client';

import { createClient } from '../../client';
import { getClientUser } from '../../auth/client';
import { convertStoryRowToStory } from '../../shared/converters';
import type { Story } from '@/types';

/**
 * Client-side story service (read-only)
 * 
 * This service provides client-side read operations for stories.
 * All mutation operations must use server actions from @/app/actions/stories.
 * All operations use the browser Supabase client.
 */

/**
 * Get all stories for the current user
 */
export async function getUserStories(): Promise<Story[]> {
  const supabase = createClient();

  const { user, error: authError } = await getClientUser();
  if (authError || !user) {
    throw new Error('User not authenticated');
  }

  const { data: stories, error: storiesError } = await supabase
    .from('stories')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (storiesError) {
    throw new Error(`Failed to fetch stories: ${storiesError.message}`);
  }

  if (!stories || stories.length === 0) {
    return [];
  }

  // Videos don't have pages - return stories with empty pages array
  return stories.map((story) => {
    return {
      id: story.id,
      title: story.title,
      pages: [], // Videos don't have pages
      styleId: story.style_id,
      audioId: story.audio_id,
      isPublic: story.is_public,
      viewCount: story.view_count,
      likeCount: story.like_count,
      commentCount: story.comment_count,
      bookmarkCount: story.bookmark_count,
      videoUrl: story.video_url,
      videoThumbnailUrl: story.video_thumbnail_url,
      videoDescription: story.video_description,
      hasVideo: story.has_video,
      videoDuration: story.video_duration,
      videoViews: story.video_views,
      userId: story.user_id,
      createdAt: story.created_at,
      updatedAt: story.updated_at,
    } as Story;
  });
}

/**
 * Get a single story by ID
 */
export async function getStoryById(storyId: string): Promise<Story | null> {
  const supabase = createClient();

  const { user, error: authError } = await getClientUser();
  if (authError || !user) {
    throw new Error('User not authenticated');
  }

  const { data: story, error: storyError } = await supabase
    .from('stories')
    .select('*')
    .eq('id', storyId)
    .eq('user_id', user.id)
    .single();

  if (storyError) {
    if (storyError.code === 'PGRST116') {
      return null; // Story not found
    }
    throw new Error(`Failed to fetch story: ${storyError.message}`);
  }

  if (!story) {
    return null;
  }

  // Videos don't have pages - return story with empty pages array
  return {
    id: story.id,
    title: story.title,
    pages: [], // Videos don't have pages
    styleId: story.style_id,
    audioId: story.audio_id,
    isPublic: story.is_public,
    viewCount: story.view_count,
    likeCount: story.like_count,
    commentCount: story.comment_count,
    bookmarkCount: story.bookmark_count,
    videoUrl: story.video_url,
    videoThumbnailUrl: story.video_thumbnail_url,
    videoDescription: story.video_description,
    hasVideo: story.has_video,
    videoDuration: story.video_duration,
    videoViews: story.video_views,
    userId: story.user_id,
    createdAt: story.created_at,
    updatedAt: story.updated_at,
  } as Story;
}


