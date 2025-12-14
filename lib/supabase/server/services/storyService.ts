/**
 * Server-side story service
 * 
 * This service provides server-side operations for managing stories.
 * All operations use the server Supabase client and can only be used in
 * Server Components, Server Actions, and Route Handlers.
 * 
 * Uses the consolidated storyRowToStory converter to eliminate code duplication.
 */

import * as storyQueries from '../queries/stories';
import { storyRowToStory, convertStoryToInsert } from '../../shared/converters';
import type { Story, StoryPage } from '@/types';
import type { StoryQueryOptions } from '../../shared/types';

/**
 * Get all stories for the authenticated user
 * 
 * @param options - Query options
 * @returns Array of stories
 */
export async function getUserStories(options: StoryQueryOptions = {}): Promise<Story[]> {
  const stories = await storyQueries.getStories(options);
  return stories.map(storyRowToStory);
}

/**
 * Get a single story by ID
 * 
 * @param storyId - Story ID
 * @param allowPublic - If true, allows fetching public stories without auth
 * @returns Story or null if not found
 */
export async function getStoryById(storyId: string, allowPublic: boolean = false): Promise<Story | null> {
  const storyData = await storyQueries.getStoryById(storyId, allowPublic);
  if (!storyData) {
    return null;
  }
  return storyRowToStory(storyData.story);
}

/**
 * Create a new story
 * Videos don't have pages, so only the story record is created
 * 
 * @param storyData - Story data to insert
 * @returns Created story ID
 */
export async function createStory(storyData: {
  title: string;
  styleId?: string;
  audioId?: string;
  pages: Omit<StoryPage, 'pageNumber'>[];
}): Promise<string> {
  console.log('[storyService.createStory] Starting story creation:', {
    title: storyData.title,
    hasStyleId: !!storyData.styleId,
    hasAudioId: !!storyData.audioId,
  });

  const storyInsert = convertStoryToInsert({
    title: storyData.title,
    styleId: storyData.styleId,
    audioId: storyData.audioId,
  });

  console.log('[storyService.createStory] Converted to insert format:', {
    title: storyInsert.title,
    style_id: storyInsert.style_id,
    audio_id: storyInsert.audio_id ? 'exists' : 'null',
    is_public: storyInsert.is_public,
  });

  try {
    const story = await storyQueries.createStory(storyInsert);
    console.log('[storyService.createStory] ✅ Story created successfully:', {
      id: story.id,
      title: story.title,
    });
    return story.id;
  } catch (error) {
    console.error('[storyService.createStory] ❌ Error creating story:', error);
    console.error('[storyService.createStory] Error details:', {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    throw error;
  }
}

/**
 * Update an existing story
 * Videos don't have pages, so only story metadata is updated
 * 
 * @param storyId - Story ID
 * @param updates - Story updates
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
    await storyQueries.updateStory(storyId, storyUpdates);
  }
}

/**
 * Delete a story
 * 
 * @param storyId - Story ID
 */
export async function deleteStory(storyId: string): Promise<void> {
  await storyQueries.deleteStory(storyId);
}

/**
 * Update a story page's image URL
 * No-op: story_pages table was removed - videos don't have pages
 * 
 * @param storyId - Story ID
 * @param pageNumber - Page number
 * @param imageUrl - Image URL
 */
export async function updateStoryPageImage(
  storyId: string,
  pageNumber: number,
  imageUrl: string
): Promise<void> {
  // Videos don't have pages, so this is a no-op
}

/**
 * Get public stories for feed
 * 
 * @param options - Query options
 * @returns Array of public stories
 */
export async function getPublicStories(options: StoryQueryOptions = {}): Promise<Story[]> {
  const publicStories = await storyQueries.getPublicStories(options);
  return publicStories.map(storyRowToStory);
}

/**
 * Increment view count for a public story
 * 
 * @param storyId - Story ID
 */
export async function incrementStoryViews(storyId: string): Promise<void> {
  await storyQueries.incrementStoryViews(storyId);
}

/**
 * Toggle story visibility (public/private)
 * 
 * @param storyId - Story ID
 * @param isPublic - Whether to make story public
 */
export async function toggleStoryVisibility(storyId: string, isPublic: boolean): Promise<void> {
  await storyQueries.toggleStoryVisibility(storyId, isPublic);
}

/**
 * Get all draft stories for the authenticated user
 * 
 * @param options - Query options
 * @returns Array of draft stories
 */
export async function getDraftStories(options: StoryQueryOptions = {}): Promise<Story[]> {
  const drafts = await storyQueries.getDraftStories(options);
  return drafts.map(storyRowToStory);
}

/**
 * Update story video information
 * 
 * @param storyId - Story ID
 * @param videoData - Video data to update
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
  const storyUpdates: Record<string, unknown> = {};
  if (videoData.videoUrl !== undefined) storyUpdates.video_url = videoData.videoUrl;
  if (videoData.videoThumbnailUrl !== undefined) storyUpdates.video_thumbnail_url = videoData.videoThumbnailUrl;
  if (videoData.videoDescription !== undefined) storyUpdates.video_description = videoData.videoDescription;
  if (videoData.hasVideo !== undefined) storyUpdates.has_video = videoData.hasVideo;
  if (videoData.videoDuration !== undefined) storyUpdates.video_duration = videoData.videoDuration;

  if (Object.keys(storyUpdates).length > 0) {
    await storyQueries.updateStory(storyId, storyUpdates);
  }
}
