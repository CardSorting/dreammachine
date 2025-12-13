'use client';

/**
 * Client-side query builders for stories (read-only)
 * 
 * This module provides type-safe query builders for read operations only.
 * All mutation operations must use server actions from @/app/actions/stories.
 * All queries use the browser Supabase client and respect Row Level Security (RLS) policies.
 * 
 * Uses shared query operations to eliminate code duplication with server queries.
 * 
 * @deprecated Mutation functions (createStory, updateStory, deleteStory, etc.) have been removed.
 * Use server actions from @/app/actions/stories for all mutations.
 */

import { createClient } from '../../client';
import { getClientUser } from '../../auth/client';
import { DatabaseError } from '../../errors';
import {
  getStoriesOperation,
  getStoryByIdOperation,
} from '../../shared/core/queryOperations';
import type {
  StoryRow,
  StoryQueryOptions,
  StoryWithPagesResult,
  TypedSupabaseClient,
} from '../../shared/types';

/**
 * Get all stories for the authenticated user (read-only)
 * 
 * @param options - Query options
 * @param options.limit - Maximum number of stories to return
 * @param options.offset - Number of stories to skip
 * @param options.orderBy - Field to order by (default: 'created_at')
 * @param options.orderDirection - Order direction (default: 'desc')
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 * @returns Array of stories
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const stories = await getStories({ limit: 10, offset: 0 });
 * ```
 */
export async function getStories(
  options: StoryQueryOptions = {},
  client?: TypedSupabaseClient
): Promise<StoryRow[]> {
  const supabase = client ?? createClient();
  const { user, error: authError } = await getClientUser();
  
  if (authError || !user) {
    throw new DatabaseError('User not authenticated');
  }

  return getStoriesOperation(supabase, user.id, options);
}

/**
 * Get a single story by ID (read-only)
 * 
 * @param storyId - Story ID
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 * @returns Story with all pages, or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const story = await getStoryById(storyId);
 * ```
 */
export async function getStoryById(
  storyId: string,
  client?: TypedSupabaseClient
): Promise<StoryWithPagesResult | null> {
  const supabase = client ?? createClient();
  const { user, error: authError } = await getClientUser();
  
  if (authError || !user) {
    throw new DatabaseError('User not authenticated');
  }

  return getStoryByIdOperation(supabase, storyId, user.id);
}
