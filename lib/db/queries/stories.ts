/**
 * Story Queries
 * 
 * Database queries for story operations
 */

import { select } from '../query-builder';
import type { Story as StoryRow } from '../types';

/**
 * Get story by ID
 */
export async function getStoryById(storyId: string): Promise<StoryRow | null> {
  const stories = await select<StoryRow>('stories', { id: storyId }, { limit: 1 });
  return stories[0] || null;
}

