/**
 * Story service for NeonDB
 */

import { 
  getStories, 
  getStoryById as getStoryByIdQuery, 
  createStory as createStoryQuery, 
  updateStory as updateStoryQuery, 
  deleteStory as deleteStoryQuery,
  incrementStoryViews as incrementStoryViewsQuery,
} from '../queries/stories';
import { execute } from '../query-builder';
import { requireUserId } from '../auth/server';
import { convertStoryToAppStory, convertStoryToInsert } from '../utils/converters';
import { select } from '../query-builder';
import type { Story, StoryInsert } from '../types';
import type { Story as AppStory, StoryPage } from '@/types';

/**
 * Get all stories for the authenticated user
 */
export async function getUserStories(options?: {
  limit?: number;
  offset?: number;
}): Promise<AppStory[]> {
  const stories = await getStories(options);
  return stories.map(convertStoryToAppStory);
}

/**
 * Get a single story by ID
 */
export async function getStoryById(storyId: string, allowPublic: boolean = false): Promise<AppStory | null> {
  const story = await getStoryByIdQuery(storyId);
  if (!story) {
    return null;
  }
  
  // Check if story is public or user owns it
  if (!allowPublic && !story.is_public) {
    const userId = await requireUserId().catch(() => null);
    if (!userId || story.user_id !== userId) {
      return null;
    }
  }
  
  return convertStoryToAppStory(story);
}

/**
 * Create a new story
 */
export async function createStory(storyData: {
  title: string;
  styleId?: string;
  audioId?: string;
  pages: Omit<StoryPage, 'pageNumber'>[];
}): Promise<string> {
  const userId = await requireUserId();
  const storyInsert = convertStoryToInsert({
    title: storyData.title,
    styleId: storyData.styleId,
    audioId: storyData.audioId,
  });
  
  const story = await createStoryQuery({
    ...storyInsert,
    user_id: userId,
  });
  
  return story.id;
}

/**
 * Update an existing story
 */
export async function updateStory(
  storyId: string,
  updates: {
    title?: string;
    styleId?: string;
    audioId?: string;
    pages?: StoryPage[];
  }
): Promise<void> {
  const storyUpdates: Record<string, unknown> = {};
  if (updates.title !== undefined) storyUpdates.title = updates.title;
  if (updates.styleId !== undefined) storyUpdates.style_id = updates.styleId;
  if (updates.audioId !== undefined) storyUpdates.audio_id = updates.audioId;

  if (Object.keys(storyUpdates).length > 0) {
    await updateStoryQuery(storyId, storyUpdates);
  }
}

/**
 * Delete a story
 */
export async function deleteStory(storyId: string): Promise<void> {
  await deleteStoryQuery(storyId);
}

/**
 * Get public stories for feed
 */
export async function getPublicStories(options?: {
  limit?: number;
  offset?: number;
}): Promise<AppStory[]> {
  const stories = await select<Story>(
    'stories',
    ['*'],
    { is_public: true },
    {
      limit: options?.limit,
      offset: options?.offset,
      orderBy: 'created_at',
      orderDirection: 'desc',
    }
  );
  return stories.map(convertStoryToAppStory);
}

/**
 * Get draft stories (not public)
 */
export async function getDraftStories(options?: {
  limit?: number;
  offset?: number;
  orderBy?: string;
  orderDirection?: 'asc' | 'desc';
}): Promise<AppStory[]> {
  const userId = await requireUserId();
  const stories = await select<Story>(
    'stories',
    ['*'],
    { user_id: userId, is_public: false },
    {
      limit: options?.limit,
      offset: options?.offset,
      orderBy: options?.orderBy || 'created_at',
      orderDirection: options?.orderDirection || 'desc',
    }
  );
  return stories.map(convertStoryToAppStory);
}

/**
 * Toggle story visibility
 */
export async function toggleStoryVisibility(storyId: string, isPublic: boolean): Promise<void> {
  await updateStoryQuery(storyId, { is_public: isPublic });
}

/**
 * Increment story views
 */
export async function incrementStoryViews(storyId: string): Promise<void> {
  await incrementStoryViewsQuery(storyId);
}

/**
 * Update story video information
 */
export async function updateStoryVideo(
  storyId: string,
  videoData: {
    videoUrl?: string;
    videoThumbnailUrl?: string;
    videoDescription?: string;
    hasVideo?: boolean;
    videoDuration?: number;
  }
): Promise<void> {
  const updates: Record<string, unknown> = {};
  if (videoData.videoUrl !== undefined) updates.video_url = videoData.videoUrl;
  if (videoData.videoThumbnailUrl !== undefined) updates.video_thumbnail_url = videoData.videoThumbnailUrl;
  if (videoData.videoDescription !== undefined) updates.video_description = videoData.videoDescription;
  if (videoData.hasVideo !== undefined) updates.has_video = videoData.hasVideo;
  if (videoData.videoDuration !== undefined) updates.video_duration = videoData.videoDuration;

  if (Object.keys(updates).length > 0) {
    await updateStoryQuery(storyId, updates);
  }
}

/**
 * Increment video views
 */
export async function incrementVideoViews(storyId: string): Promise<void> {
  await execute(
    'UPDATE stories SET video_views = video_views + 1 WHERE id = $1',
    [storyId]
  );
}
