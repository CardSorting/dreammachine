/**
 * Story Service
 * 
 * Server-side story operations
 */

import 'server-only';
import { getCurrentUser } from '@/lib/auth/server';
import { select, update, insert, del, execute } from '../query-builder';
import { convertStoryToAppStory } from '../utils/converters';
import type { Story as StoryRow } from '../types';
import type { Story } from '@/types';

export interface CreateStoryInput {
  title: string;
  styleId?: string;
  audioId?: string;
  pages?: any[];
  isPublic?: boolean;
}

/**
 * Get story by ID
 */
export async function getStoryById(
  storyId: string,
  allowPublic: boolean = false
): Promise<Story | null> {
  const user = await getCurrentUser();
  
  const stories = await select<StoryRow>('stories', { id: storyId }, { limit: 1 });
  const story = stories[0];
  
  if (!story) {
    return null;
  }

  // Check access
  if (!allowPublic && story.user_id !== user?.id && !story.is_public) {
    throw new Error('Story not found or access denied');
  }

  return convertStoryToAppStory(story);
}

/**
 * Create a new story
 */
export async function createStory(input: CreateStoryInput): Promise<string> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }

  const story = await insert<StoryRow>('stories', {
    user_id: user.id,
    title: input.title,
    description: null,
    audio_url: input.audioId || null,
    video_url: null,
    thumbnail_url: null,
    style: input.styleId || null,
    is_public: input.isPublic !== false, // Default to public
    created_at: new Date(),
    updated_at: null,
  });

  return story.id;
}

/**
 * Update story
 */
export async function updateStory(
  storyId: string,
  updates: {
    title?: string;
    styleId?: string;
    audioId?: string;
    videoUrl?: string;
    thumbnailUrl?: string;
    isPublic?: boolean;
  }
): Promise<Story> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }

  // Verify ownership
  const existing = await getStoryById(storyId);
  if (!existing || existing.userId !== user.id) {
    throw new Error('Story not found or access denied');
  }

  const dbUpdates: Record<string, unknown> = {
    updated_at: new Date(),
  };

  if (updates.title !== undefined) dbUpdates.title = updates.title;
  if (updates.styleId !== undefined) dbUpdates.style = updates.styleId;
  if (updates.audioId !== undefined) dbUpdates.audio_url = updates.audioId;
  if (updates.videoUrl !== undefined) dbUpdates.video_url = updates.videoUrl;
  if (updates.thumbnailUrl !== undefined) dbUpdates.thumbnail_url = updates.thumbnailUrl;
  if (updates.isPublic !== undefined) dbUpdates.is_public = updates.isPublic;

  const updated = await update<StoryRow>('stories', dbUpdates, { id: storyId });
  return convertStoryToAppStory(updated);
}

/**
 * Delete story
 */
export async function deleteStory(storyId: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }

  // Verify ownership
  const existing = await getStoryById(storyId);
  if (!existing || existing.userId !== user.id) {
    throw new Error('Story not found or access denied');
  }

  await del('stories', { id: storyId });
}

/**
 * Get user's stories
 */
export async function getUserStories(options: {
  limit?: number;
  offset?: number;
} = {}): Promise<Story[]> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }

  const { limit = 20, offset = 0 } = options;
  const stories = await execute<StoryRow>(
    `
    SELECT * FROM stories
    WHERE user_id = $1
    ORDER BY created_at DESC
    LIMIT $2 OFFSET $3
    `,
    [user.id, limit, offset]
  );

  return stories.map(convertStoryToAppStory);
}

/**
 * Get public stories
 */
export async function getPublicStories(options: {
  limit?: number;
  offset?: number;
} = {}): Promise<Story[]> {
  const { limit = 20, offset = 0 } = options;
  const stories = await execute<StoryRow>(
    `
    SELECT * FROM stories
    WHERE is_public = true
    ORDER BY created_at DESC
    LIMIT $1 OFFSET $2
    `,
    [limit, offset]
  );

  return stories.map(convertStoryToAppStory);
}

/**
 * Increment story views
 */
export async function incrementStoryViews(storyId: string): Promise<void> {
  await execute(
    `
    UPDATE stories
    SET view_count = COALESCE(view_count, 0) + 1
    WHERE id = $1
    `,
    [storyId]
  );
}

