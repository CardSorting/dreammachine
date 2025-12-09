/**
 * Server-side story service
 * 
 * This service provides server-side operations for managing stories.
 * All operations use the server Supabase client and can only be used in
 * Server Components, Server Actions, and Route Handlers.
 */

import * as storyQueries from '../queries/stories';
import type { Database } from '../../types';
import type { Story, StoryPage } from '@/types';

type StoryRow = Database['public']['Tables']['stories']['Row'];
type StoryPageRow = Database['public']['Tables']['story_pages']['Row'];

/**
 * Convert database story row to application Story type
 */
function convertStoryRowToStory(story: StoryRow, pages: StoryPageRow[]): Story {
  const storyPages: StoryPage[] = pages.map((page) => ({
    pageNumber: page.page_number,
    slideTitle: page.slide_title || undefined,
    narration: page.narration,
    imagePrompt: page.image_prompt,
    imageData: page.image_data || undefined,
    startTime: page.start_time || undefined,
  }));

  return {
    id: story.id,
    title: story.title,
    pages: storyPages,
    styleId: story.style_id || undefined,
    audioId: story.audio_id || undefined,
  };
}

/**
 * Get all stories for the authenticated user
 * 
 * @param options - Query options
 * @returns Array of stories
 */
export async function getUserStories(options: {
  limit?: number;
  offset?: number;
  orderBy?: keyof StoryRow;
  orderDirection?: 'asc' | 'desc';
} = {}): Promise<Story[]> {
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
  const story = await storyQueries.createStory({
    title: storyData.title,
    style_id: storyData.styleId || null,
    audio_id: storyData.audioId || null,
  });

  // Create pages
  const pagesData = storyData.pages.map((page, index) => ({
    page_number: index + 1,
    slide_title: page.slideTitle || null,
    narration: page.narration,
    image_prompt: page.imagePrompt,
    image_data: page.imageData || null,
    start_time: page.startTime || null,
  }));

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
    const pagesData = updates.pages.map((page) => ({
      page_number: page.pageNumber,
      slide_title: page.slideTitle || null,
      narration: page.narration,
      image_prompt: page.imagePrompt,
      image_data: page.imageData || null,
      start_time: page.startTime || null,
    }));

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

