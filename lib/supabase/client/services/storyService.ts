'use client';

/**
 * Client-side story service (read-only)
 * 
 * This service provides client-side read operations for stories.
 * All mutation operations must use server actions from @/app/actions/stories.
 * All operations use the browser Supabase client.
 * 
 * Uses the consolidated storyRowToStory converter to eliminate code duplication.
 */

import { createClient } from '../../client';
import { getClientUser } from '../../auth/client';
import { storyRowToStory } from '../../shared/converters';
import { getStoriesOperation, getStoryByIdOperation } from '../../shared/core/queryOperations';
import type { Story } from '@/types';

/**
 * Get all stories for the current user
 */
export async function getUserStories(): Promise<Story[]> {
  const supabase = createClient();

  const { user, error: authError } = await getClientUser();
  if (authError || !user) {
    throw new Error('User not authenticated');
  }

  const stories = await getStoriesOperation(supabase, user.id, {});
  return stories.map(storyRowToStory);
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

  const result = await getStoryByIdOperation(supabase, storyId, user.id);
  if (!result) {
    return null;
  }

  return storyRowToStory(result.story);
}
