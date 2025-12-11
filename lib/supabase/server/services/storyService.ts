/**
 * Server-side story service
 * 
 * This service provides server-side operations for managing stories.
 * All operations use the server Supabase client and can only be used in
 * Server Components, Server Actions, and Route Handlers.
 */

import * as storyQueries from '../queries/stories';
import { convertStoryRowToStory, convertStoryPageToInsert, convertStoryToInsert } from '../../shared/converters';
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
    } as Story;
  });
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
  // Videos don't have pages - return story with empty pages array
  return {
    id: storyData.story.id,
    title: storyData.story.title,
    pages: [], // Videos don't have pages
    styleId: storyData.story.style_id,
    audioId: storyData.story.audio_id,
    isPublic: storyData.story.is_public,
    viewCount: storyData.story.view_count,
    likeCount: storyData.story.like_count,
    commentCount: storyData.story.comment_count,
    bookmarkCount: storyData.story.bookmark_count,
    videoUrl: storyData.story.video_url,
    videoThumbnailUrl: storyData.story.video_thumbnail_url,
    videoDescription: storyData.story.video_description,
    hasVideo: storyData.story.has_video,
    videoDuration: storyData.story.video_duration,
    videoViews: storyData.story.video_views,
    userId: storyData.story.user_id,
  } as Story;
}

/**
 * Create a new story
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
  const storyInsert = convertStoryToInsert({
    title: storyData.title,
    styleId: storyData.styleId,
    audioId: storyData.audioId,
  });

  const story = await storyQueries.createStory(storyInsert);

  // Create pages (only if pages exist - videos don't have pages)
  if (storyData.pages && storyData.pages.length > 0) {
    const pagesData = storyData.pages.map((page, index) =>
      convertStoryPageToInsert(page, index + 1)
    );
    // Note: story_pages table was removed, so this will fail
    // For videos, we skip page creation
    try {
      await storyQueries.createStoryPages(story.id, pagesData);
    } catch (error) {
      // Ignore error if story_pages table doesn't exist (expected for videos)
      console.warn('Could not create story pages (expected for videos):', error);
    }
  }

  return story.id;
}

/**
 * Update an existing story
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
  const storyUpdates: any = {};
  if (updates.title !== undefined) storyUpdates.title = updates.title;
  if (updates.styleId !== undefined) storyUpdates.style_id = updates.styleId;
  if (updates.audioId !== undefined) storyUpdates.audio_id = updates.audioId;

  if (Object.keys(storyUpdates).length > 0) {
    await storyQueries.updateStory(storyId, storyUpdates);
  }

  // Update pages (only if pages exist - videos don't have pages)
  if (updates.pages && updates.pages.length > 0) {
    const pagesData = updates.pages.map((page) =>
      convertStoryPageToInsert(page, page.pageNumber)
    );
    // Note: story_pages table was removed, so this will fail
    // For videos, we skip page updates
    try {
      await storyQueries.updateStoryPages(storyId, pagesData);
    } catch (error) {
      // Ignore error if story_pages table doesn't exist (expected for videos)
      console.warn('Could not update story pages (expected for videos):', error);
    }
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
  // Note: story_pages table was removed, so this will fail
  // For videos, we skip page image updates
  try {
    await storyQueries.updateStoryPageImage(storyId, pageNumber, imageUrl);
  } catch (error) {
    // Ignore error if story_pages table doesn't exist (expected for videos)
    console.warn('Could not update story page image (expected for videos):', error);
  }
}

/**
 * Get public stories for gallery
 * 
 * @param options - Query options
 * @returns Array of public stories
 */
export async function getPublicStories(options: StoryQueryOptions = {}): Promise<Story[]> {
  const publicStories = await storyQueries.getPublicStories(options);
  
  // Videos don't have pages - return stories with empty pages array
  return publicStories.map((story) => {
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
      creatorName: story.creator_name,
      creatorAvatar: story.creator_avatar,
    } as Story;
  });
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
  const storyUpdates: any = {};
  if (videoData.videoUrl !== undefined) storyUpdates.video_url = videoData.videoUrl;
  if (videoData.videoThumbnailUrl !== undefined) storyUpdates.video_thumbnail_url = videoData.videoThumbnailUrl;
  if (videoData.videoDescription !== undefined) storyUpdates.video_description = videoData.videoDescription;
  if (videoData.hasVideo !== undefined) storyUpdates.has_video = videoData.hasVideo;
  if (videoData.videoDuration !== undefined) storyUpdates.video_duration = videoData.videoDuration;

  if (Object.keys(storyUpdates).length > 0) {
    await storyQueries.updateStory(storyId, storyUpdates);
  }
}

