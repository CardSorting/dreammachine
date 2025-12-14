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
import { verifySession } from '../../auth/utils/verifySession';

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
  console.log('[createStoryOperation] Attempting to create story:', {
    userId,
    storyData: {
      title: storyData.title,
      style_id: storyData.style_id,
      audio_id: storyData.audio_id ? 'exists' : 'null',
      is_public: storyData.is_public,
    },
  });

  // Verify session exists and is valid - this is critical for RLS policies
  // verifySession ensures auth.uid() will be available for the RLS policy check
  let authUser;
  try {
    authUser = await verifySession(client, userId);
  } catch (error) {
    console.error('[createStoryOperation] Session verification failed:', error);
    throw error;
  }

  console.log('[createStoryOperation] Auth user verified:', authUser.id);
  console.log('[createStoryOperation] User ID match:', authUser.id === userId);

  const insertData = {
    ...storyData,
    user_id: userId,
  };

  console.log('[createStoryOperation] Insert data:', {
    ...insertData,
    audio_id: insertData.audio_id ? 'exists' : 'null',
  });

  const { data, error } = await client
    .from('stories')
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error('[createStoryOperation] Database error:', {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
      userId,
      authUserId: authUser.id,
    });

    // Check for RLS policy violations
    if (error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('row-level security')) {
      console.error('[createStoryOperation] RLS POLICY VIOLATION DETECTED');
      console.error('[createStoryOperation] This means auth.uid() does not match user_id in the insert');
      console.error('[createStoryOperation] Possible causes:');
      console.error('[createStoryOperation] 1. Session is not properly loaded from cookies');
      console.error('[createStoryOperation] 2. auth.uid() is returning null');
      console.error('[createStoryOperation] 3. RLS policy is incorrectly configured');
      console.error('[createStoryOperation] 4. Server client is not using the authenticated session');
      
      // Try to get session to debug
      const { data: { session } } = await client.auth.getSession();
      console.error('[createStoryOperation] Current session:', {
        exists: !!session,
        userId: session?.user?.id,
        expiresAt: session?.expires_at,
      });
    }

    throw handleDatabaseError(error);
  }

  if (!data) {
    console.error('[createStoryOperation] No data returned from insert');
    throw new Error('Failed to create story: Insert succeeded but no data returned');
  }

  console.log('[createStoryOperation] Successfully created story:', {
    id: data.id,
    title: data.title,
    user_id: data.user_id,
    is_public: data.is_public,
  });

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

