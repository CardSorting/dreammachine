/**
 * Story queries for NeonDB
 */

import { select, selectOne, insert, update as updateRow, deleteRow, execute } from '../query-builder';
import { requireUserId } from '../auth/session';
import type { Story, StoryInsert, StoryUpdate, StoryPage, StoryPageInsert } from '../types';

/**
 * Get stories for current user
 */
export async function getStories(options?: {
  limit?: number;
  offset?: number;
  orderBy?: string;
  orderDirection?: 'asc' | 'desc';
}): Promise<Story[]> {
  const userId = await requireUserId();
  return select<Story>(
    'stories',
    ['*'],
    { user_id: userId },
    {
      limit: options?.limit,
      offset: options?.offset,
      orderBy: options?.orderBy || 'created_at',
      orderDirection: options?.orderDirection || 'desc',
    }
  );
}

/**
 * Get story by ID
 */
export async function getStoryById(storyId: string): Promise<Story | null> {
  return selectOne<Story>('stories', ['*'], { id: storyId });
}

/**
 * Get story pages
 */
export async function getStoryPages(storyId: string): Promise<StoryPage[]> {
  return select<StoryPage>(
    'story_pages',
    ['*'],
    { story_id: storyId },
    { orderBy: 'page_number', orderDirection: 'asc' }
  );
}

/**
 * Create a new story
 */
export async function createStory(data: StoryInsert): Promise<Story> {
  return insert<Story>('stories', data);
}

/**
 * Update a story
 */
export async function updateStory(storyId: string, data: StoryUpdate): Promise<Story | null> {
  const userId = await requireUserId();
  return updateRow<Story>('stories', data, { id: storyId, user_id: userId });
}

/**
 * Delete a story
 */
export async function deleteStory(storyId: string): Promise<void> {
  const userId = await requireUserId();
  await deleteRow('stories', { id: storyId, user_id: userId });
}

/**
 * Increment story views
 */
export async function incrementStoryViews(storyId: string): Promise<void> {
  await execute(
    'UPDATE stories SET view_count = view_count + 1 WHERE id = $1',
    [storyId]
  );
}
