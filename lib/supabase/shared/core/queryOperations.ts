/**
 * Core query operations for stories
 * 
 * This module provides shared query operation logic that can be used
 * by both client and server implementations, following DRY principles.
 * 
 * These are pure functions that work with any Supabase client instance,
 * eliminating code duplication between client and server queries.
 * 
 * ⚠️ IMPORTANT: This module must NOT import any client or server-specific code.
 * It only uses shared types and utilities to maintain proper decoupling.
 */

import type { TypedSupabaseClient } from '../types';
import type { StoryRow, StoryQueryOptions, StoryWithPagesResult } from '../types';
import type { Database } from '../../types';
import { handleDatabaseError } from '../../errors';
import { preventClientServerMixing } from '../guards';

// Ensure this shared module doesn't accidentally import client/server code
preventClientServerMixing('shared/core/queryOperations');

/**
 * Get all stories for a user (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param userId - User ID to fetch stories for
 * @param options - Query options
 * @returns Array of story rows
 */
export async function getStoriesOperation(
  client: TypedSupabaseClient,
  userId: string,
  options: StoryQueryOptions = {}
): Promise<StoryRow[]> {
  const {
    limit = 20,
    offset = 0,
    orderBy = 'created_at',
    orderDirection = 'desc',
  } = options;

  const { data, error } = await client
    .from('stories')
    .select('*')
    .eq('user_id', userId)
    .order(orderBy, { ascending: orderDirection === 'asc' })
    .range(offset, offset + limit - 1);

  if (error) {
    throw handleDatabaseError(error);
  }

  return data || [];
}

/**
 * Get a single story by ID (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param storyId - Story ID
 * @param userId - User ID for ownership check (optional - if not provided, only fetches public stories)
 * @returns Story with pages result, or null if not found
 */
export async function getStoryByIdOperation(
  client: TypedSupabaseClient,
  storyId: string,
  userId?: string
): Promise<StoryWithPagesResult | null> {
  let query = client
    .from('stories')
    .select('*')
    .eq('id', storyId);

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data: story, error } = await query.single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null; // Not found
    }
    throw handleDatabaseError(error);
  }

  if (!story) {
    return null;
  }

  // Videos don't have pages - story_pages table was removed
  return {
    story,
    pages: [],
  };
}

/**
 * Get draft stories for a user (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param userId - User ID
 * @param options - Query options
 * @returns Array of draft story rows
 */
export async function getDraftStoriesOperation(
  client: TypedSupabaseClient,
  userId: string,
  options: StoryQueryOptions = {}
): Promise<StoryRow[]> {
  const {
    limit = 20,
    offset = 0,
    orderBy = 'created_at',
    orderDirection = 'desc',
  } = options;

  const { data, error } = await client
    .from('stories')
    .select('*')
    .eq('user_id', userId)
    .eq('is_public', false)
    .order(orderBy, { ascending: orderDirection === 'asc' })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('[getDraftStoriesOperation] Database error:', error);
    throw handleDatabaseError(error);
  }

  console.log('[getDraftStoriesOperation] Query result:', {
    userId,
    count: data?.length || 0,
    drafts: data?.map(s => ({ 
      id: s.id, 
      title: s.title, 
      is_public: s.is_public,
      has_video: s.has_video,
      video_url: s.video_url ? 'exists' : 'missing',
      video_thumbnail_url: s.video_thumbnail_url ? 'exists' : 'missing'
    }))
  });

  return data || [];
}

/**
 * Get public stories with creator info (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param options - Query options
 * @returns Array of public story rows with creator info
 */
export async function getPublicStoriesOperation(
  client: TypedSupabaseClient,
  options: StoryQueryOptions = {}
): Promise<Array<StoryRow & { creator_name: string | null; creator_avatar: string | null }>> {
  const {
    limit = 20,
    offset = 0,
    orderBy = 'created_at',
    orderDirection = 'desc',
  } = options;

  const { data, error } = await client
    .from('stories')
    .select(`
      *,
      profiles!stories_user_id_fkey (
        full_name,
        avatar_url
      )
    `)
    .eq('is_public', true)
    .order(orderBy, { ascending: orderDirection === 'asc' })
    .range(offset, offset + limit - 1);

  if (error) {
    throw handleDatabaseError(error);
  }

  // Transform the data to flatten creator info
  return (data || []).map((story: any) => ({
    ...story,
    creator_name: story.profiles?.full_name || null,
    creator_avatar: story.profiles?.avatar_url || null,
  }));
}

/**
 * Create a new story (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param storyData - Story data to insert
 * @param userId - User ID
 * @returns Created story row
 */
export async function createStoryOperation(
  client: TypedSupabaseClient,
  storyData: Omit<Database['public']['Tables']['stories']['Insert'], 'user_id' | 'created_at' | 'updated_at'>,
  userId: string
): Promise<StoryRow> {
  const { data, error } = await client
    .from('stories')
    .insert({
      ...storyData,
      user_id: userId,
    })
    .select()
    .single();

  if (error) {
    throw handleDatabaseError(error);
  }

  if (!data) {
    throw new Error('Failed to create story');
  }

  return data;
}

/**
 * Update a story (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param storyId - Story ID
 * @param updates - Story updates
 * @param userId - User ID for ownership check
 * @returns Updated story row
 */
export async function updateStoryOperation(
  client: TypedSupabaseClient,
  storyId: string,
  updates: Database['public']['Tables']['stories']['Update'],
  userId: string
): Promise<StoryRow> {
  const { data, error } = await client
    .from('stories')
    .update(updates)
    .eq('id', storyId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    throw handleDatabaseError(error);
  }

  if (!data) {
    throw new Error('Story not found');
  }

  return data;
}

/**
 * Delete a story (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param storyId - Story ID
 * @param userId - User ID for ownership check
 */
export async function deleteStoryOperation(
  client: TypedSupabaseClient,
  storyId: string,
  userId: string
): Promise<void> {
  const { error } = await client
    .from('stories')
    .delete()
    .eq('id', storyId)
    .eq('user_id', userId);

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Increment story views (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param storyId - Story ID
 */
export async function incrementStoryViewsOperation(
  client: TypedSupabaseClient,
  storyId: string
): Promise<void> {
  const { error } = await client.rpc('increment_story_views', {
    story_id_param: storyId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Toggle story visibility (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param storyId - Story ID
 * @param isPublic - New visibility state
 * @param userId - User ID for ownership check
 * @returns Updated story row
 */
export async function toggleStoryVisibilityOperation(
  client: TypedSupabaseClient,
  storyId: string,
  isPublic: boolean,
  userId: string
): Promise<StoryRow> {
  const { data, error } = await client
    .from('stories')
    .update({ is_public: isPublic })
    .eq('id', storyId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    throw handleDatabaseError(error);
  }

  if (!data) {
    throw new Error('Story not found');
  }

  return data;
}

