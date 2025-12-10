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
  
  // Fetch pages for each story
  const storiesWithPages = await Promise.all(
    stories.map(async (story) => {
      const storyData = await storyQueries.getStoryById(story.id);
      if (!storyData) {
        return null;
      }
      return convertStoryRowToStory(storyData.story, storyData.pages);
    })
  );

  return storiesWithPages.filter((story): story is Story => story !== null);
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
  return convertStoryRowToStory(storyData.story, storyData.pages);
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

  // Create pages
  const pagesData = storyData.pages.map((page, index) =>
    convertStoryPageToInsert(page, index + 1)
  );

  await storyQueries.createStoryPages(story.id, pagesData);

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

  if (updates.pages) {
    const pagesData = updates.pages.map((page) =>
      convertStoryPageToInsert(page, page.pageNumber)
    );

    await storyQueries.updateStoryPages(storyId, pagesData);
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
  await storyQueries.updateStoryPageImage(storyId, pageNumber, imageUrl);
}

/**
 * Get public stories for gallery
 * 
 * @param options - Query options
 * @returns Array of public stories
 */
export async function getPublicStories(options: StoryQueryOptions = {}): Promise<Story[]> {
  const publicStories = await storyQueries.getPublicStories(options);
  
  // Fetch pages for each story
  const storiesWithPages = await Promise.all(
    publicStories.map(async (story) => {
      const storyData = await storyQueries.getStoryById(story.id, true);
      if (!storyData) {
        return null;
      }
      // Include creator info from the join
      return convertStoryRowToStory(
        { ...storyData.story, creator_name: story.creator_name, creator_avatar: story.creator_avatar },
        storyData.pages
      );
    })
  );

  return storiesWithPages.filter((story): story is Story => story !== null);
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

