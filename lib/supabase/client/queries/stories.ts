'use client';

/**
 * Client-side query builders for stories (read-only)
 * 
 * This module provides type-safe query builders for read operations only.
 * All mutation operations must use server actions from @/app/actions/stories.
 * All queries use the browser Supabase client and respect Row Level Security (RLS) policies.
 * 
 * @deprecated Mutation functions (createStory, updateStory, deleteStory, etc.) have been removed.
 * Use server actions from @/app/actions/stories for all mutations.
 */

import { createClient } from '../../client';
import { getClientUser } from '../../auth/client';
import { DatabaseError, handleDatabaseError } from '../../errors';
import type {
  StoryRow,
  StoryQueryOptions,
  StoryWithPagesResult,
} from '../../shared/types';

/**
 * Get all stories for the authenticated user (read-only)
 * 
 * @param options - Query options
 * @param options.limit - Maximum number of stories to return
 * @param options.offset - Number of stories to skip
 * @param options.orderBy - Field to order by (default: 'created_at')
 * @param options.orderDirection - Order direction (default: 'desc')
 * @returns Array of stories
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const stories = await getStories({ limit: 10, offset: 0 });
 * ```
 */
export async function getStories(options: StoryQueryOptions = {}): Promise<StoryRow[]> {
  const supabase = createClient();
  const { user, error: authError } = await getClientUser();
  
  if (authError || !user) {
    throw new DatabaseError('User not authenticated');
  }

  const {
    limit = 20,
    offset = 0,
    orderBy = 'created_at',
    orderDirection = 'desc',
  } = options;

  const query = supabase
    .from('stories')
    .select('*')
    .eq('user_id', user.id)
    .order(orderBy, { ascending: orderDirection === 'asc' })
    .range(offset, offset + limit - 1);

  const { data, error } = await query;

  if (error) {
    throw handleDatabaseError(error);
  }

  return data || [];
}

/**
 * Get a single story by ID (read-only)
 * 
 * @param storyId - Story ID
 * @returns Story with all pages, or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const story = await getStoryById(storyId);
 * ```
 */
export async function getStoryById(storyId: string): Promise<StoryWithPagesResult | null> {
  const supabase = createClient();
  const { user, error: authError } = await getClientUser();
  
  if (authError || !user) {
    throw new DatabaseError('User not authenticated');
  }

  // Get story
  const { data: story, error: storyError } = await supabase
    .from('stories')
    .select('*')
    .eq('id', storyId)
    .eq('user_id', user.id)
    .single();

  if (storyError) {
    if (storyError.code === 'PGRST116') {
      return null; // Not found
    }
    throw handleDatabaseError(storyError);
  }

  if (!story) {
    return null;
  }

  // Get pages
  const { data: pages, error: pagesError } = await supabase
    .from('story_pages')
    .select('*')
    .eq('story_id', storyId)
    .order('page_number', { ascending: true });

  if (pagesError) {
    throw handleDatabaseError(pagesError);
  }

  return {
    story,
    pages: pages || [],
  };
}

