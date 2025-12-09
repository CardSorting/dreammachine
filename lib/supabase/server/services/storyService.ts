/**
 * Server-side story service
 * 
 * This service provides server-side operations for managing stories.
 * All operations use the server Supabase client and can only be used in
 * Server Components, Server Actions, and Route Handlers.
 */

import * as storyQueries from '../queries/stories';
import { convertStoryRowToStory, convertStoryPageToInsert, convertStoryToInsert } from '../shared/converters';
import type { Story, StoryPage } from '@/types';
import type { StoryQueryOptions } from '../shared/types';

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
 * @returns Story or null if not found
 */
export async function getStoryById(storyId: string): Promise<Story | null> {
  const storyData = await storyQueries.getStoryById(storyId);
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

