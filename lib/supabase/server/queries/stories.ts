/**
 * Reusable query builders for stories
 * 
 * This module provides type-safe query builders for common story operations.
 * All queries respect Row Level Security (RLS) policies.
 * 
 * Uses shared query operations to eliminate code duplication with client queries.
 */

import { createClient } from '../../server';
import { requireServerUserId } from '../../auth/server';
import { NotFoundError } from '../../errors';
import {
  getStoriesOperation,
  getStoryByIdOperation,
  getDraftStoriesOperation,
  getPublicStoriesOperation,
  createStoryOperation,
  updateStoryOperation,
  deleteStoryOperation,
  incrementStoryViewsOperation,
  toggleStoryVisibilityOperation,
} from '../../shared/core/queryOperations';
import type {
  StoryRow,
  StoryInsert,
  StoryUpdate,
  StoryPageRow,
  StoryPageInsert,
  StoryQueryOptions,
  StoryWithPagesResult,
  TypedSupabaseClient,
} from '../../shared/types';

/**
 * Get all stories for the authenticated user
 * 
 * @param options - Query options
 * @param options.limit - Maximum number of stories to return
 * @param options.offset - Number of stories to skip
 * @param options.orderBy - Field to order by (default: 'created_at')
 * @param options.orderDirection - Order direction (default: 'desc')
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 * @returns Array of stories with their page counts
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
  const supabase = client ?? await createClient();
  const userId = await requireServerUserId();
  return getStoriesOperation(supabase, userId, options);
}

/**
 * Get all draft stories (is_public = false) for the authenticated user
 * 
 * @param options - Query options
 * @param options.limit - Maximum number of stories to return
 * @param options.offset - Number of stories to skip
 * @param options.orderBy - Field to order by (default: 'created_at')
 * @param options.orderDirection - Order direction (default: 'desc')
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 * @returns Array of draft stories
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const drafts = await getDraftStories({ limit: 10, offset: 0 });
 * ```
 */
export async function getDraftStories(
  options: StoryQueryOptions = {},
  client?: TypedSupabaseClient
): Promise<StoryRow[]> {
  const supabase = client ?? await createClient();
  const userId = await requireServerUserId();
  return getDraftStoriesOperation(supabase, userId, options);
}

/**
 * Get a single story by ID
 * 
 * @param storyId - Story ID
 * @param allowPublic - If true, allows fetching public stories without auth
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
  allowPublic: boolean = false,
  client?: TypedSupabaseClient
): Promise<StoryWithPagesResult | null> {
  const supabase = client ?? await createClient();
  
  if (allowPublic) {
    // For public access, don't require user ID
    return getStoryByIdOperation(supabase, storyId);
  } else {
    // Require auth and ownership
    const userId = await requireServerUserId();
    return getStoryByIdOperation(supabase, storyId, userId);
  }
}

/**
 * Create a new story
 * 
 * @param storyData - Story data to insert
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 * @returns Created story
 * @throws {DatabaseError} If creation fails
 * 
 * @example
 * ```ts
 * const story = await createStory({
 *   title: 'My Story',
 *   style_id: 'anime',
 * });
 * ```
 */
export async function createStory(
  storyData: Omit<StoryInsert, 'user_id' | 'created_at' | 'updated_at'>,
  client?: TypedSupabaseClient
): Promise<StoryRow> {
  console.log('[createStory query] Starting story creation');
  const supabase = client ?? await createClient();
  console.log('[createStory query] Client created');
  
  const userId = await requireServerUserId();
  console.log('[createStory query] User ID obtained:', userId);
  
  // CRITICAL: Verify session is available before calling operation
  // This is essential for RLS policies - auth.uid() must be available
  console.log('[createStory query] Verifying session availability for RLS...');
  
  const { data: { session: preInsertSession }, error: sessionError } = await supabase.auth.getSession();
  const { data: { user: preInsertUser }, error: userError } = await supabase.auth.getUser();
  
  console.log('[createStory query] Pre-operation session check:', {
    hasSession: !!preInsertSession,
    sessionUserId: preInsertSession?.user?.id,
    sessionExpiresAt: preInsertSession?.expires_at,
    hasUser: !!preInsertUser,
    userUserId: preInsertUser?.id,
    expectedUserId: userId,
    sessionError: sessionError?.message,
    userError: userError?.message,
  });
  
  // Check if session is missing
  if (!preInsertSession) {
    console.error('[createStory query] ❌ CRITICAL: No session found!');
    console.error('[createStory query] This means auth.uid() will return NULL');
    console.error('[createStory query] RLS policy will REJECT the insert');
    console.error('[createStory query] Session error:', sessionError?.message || 'No error (session just missing)');
    
    // Try to diagnose the issue
    const { cookies } = await import('next/headers');
    const cookieStore = await cookies();
    const allCookies = cookieStore.getAll();
    const sessionCookies = allCookies.filter(
      (c) => c.name.includes('sb-') || c.name.includes('supabase')
    );
    console.error('[createStory query] Cookie diagnosis:', {
      totalCookies: allCookies.length,
      sessionCookies: sessionCookies.length,
      sessionCookieNames: sessionCookies.map((c) => c.name),
    });
    
    throw new Error(
      `Session verification failed: No active session found. ` +
      `This will cause RLS policy violation. ` +
      `Session cookies found: ${sessionCookies.length}. ` +
      `Error: ${sessionError?.message || 'No session'}`
    );
  }
  
  // Check if user is missing
  if (!preInsertUser) {
    console.error('[createStory query] ❌ CRITICAL: Session exists but no user!');
    console.error('[createStory query] Session expires at:', preInsertSession.expires_at);
    console.error('[createStory query] User error:', userError?.message);
    throw new Error(
      `Session exists but user is not available. ` +
      `This may indicate an expired session. ` +
      `Error: ${userError?.message || 'No user in session'}`
    );
  }
  
  // Check if user ID matches
  if (preInsertUser.id !== userId) {
    console.error('[createStory query] ❌ CRITICAL: User ID mismatch!');
    console.error('[createStory query] Session user ID:', preInsertUser.id);
    console.error('[createStory query] Expected user ID:', userId);
    throw new Error(
      `User ID mismatch: Session user (${preInsertUser.id}) does not match expected user (${userId})`
    );
  }
  
  // Verify session is not expired
  if (preInsertSession.expires_at) {
    const now = Math.floor(Date.now() / 1000);
    if (preInsertSession.expires_at <= now) {
      console.error('[createStory query] ❌ CRITICAL: Session is expired!');
      console.error('[createStory query] Expires at:', preInsertSession.expires_at);
      console.error('[createStory query] Current time:', now);
      throw new Error('Session has expired. Please refresh and try again.');
    }
  }
  
  console.log('[createStory query] ✅ Session verified - auth.uid() should be available for RLS');
  console.log('[createStory query] Calling createStoryOperation...');
  return createStoryOperation(supabase, storyData, userId);
}

/**
 * Update an existing story
 * 
 * @param storyId - Story ID
 * @param updates - Story updates
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 * @returns Updated story
 * @throws {DatabaseError} If update fails
 * @throws {NotFoundError} If story not found
 * 
 * @example
 * ```ts
 * const updated = await updateStory(storyId, { title: 'New Title' });
 * ```
 */
export async function updateStory(
  storyId: string,
  updates: StoryUpdate,
  client?: TypedSupabaseClient
): Promise<StoryRow> {
  const supabase = client ?? await createClient();
  const userId = await requireServerUserId();
  
  try {
    return await updateStoryOperation(supabase, storyId, updates, userId);
  } catch (error) {
    if (error instanceof Error && error.message === 'Story not found') {
      throw new NotFoundError('Story not found', 'story', storyId);
    }
    throw error;
  }
}

/**
 * Delete a story
 * 
 * @param storyId - Story ID
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 * @throws {DatabaseError} If deletion fails
 * @throws {NotFoundError} If story not found
 * 
 * @example
 * ```ts
 * await deleteStory(storyId);
 * ```
 */
export async function deleteStory(
  storyId: string,
  client?: TypedSupabaseClient
): Promise<void> {
  const supabase = client ?? await createClient();
  const userId = await requireServerUserId();
  return deleteStoryOperation(supabase, storyId, userId);
}

/**
 * Create story pages
 * @deprecated story_pages table was removed - videos don't have pages. This function is a no-op.
 * 
 * @param storyId - Story ID
 * @param pages - Array of page data
 * @returns Empty array (no-op)
 */
export async function createStoryPages(
  storyId: string,
  pages: Omit<StoryPageInsert, 'story_id' | 'created_at'>[]
): Promise<StoryPageRow[]> {
  // Videos don't have pages - this is a no-op
  return [];
}

/**
 * Update story pages (replaces all pages)
 * @deprecated story_pages table was removed - videos don't have pages. This function is a no-op.
 * 
 * @param storyId - Story ID
 * @param pages - Array of page data
 * @returns Empty array (no-op)
 */
export async function updateStoryPages(
  storyId: string,
  pages: Omit<StoryPageInsert, 'story_id' | 'created_at'>[]
): Promise<StoryPageRow[]> {
  // Videos don't have pages - this is a no-op
  return [];
}

/**
 * Update a single story page's image data
 * @deprecated story_pages table was removed - videos don't have pages. This function is a no-op.
 * 
 * @param storyId - Story ID
 * @param pageNumber - Page number
 * @param imageData - Image URL or data
 */
export async function updateStoryPageImage(
  storyId: string,
  pageNumber: number,
  imageData: string
): Promise<void> {
  // Videos don't have pages - this is a no-op
}

/**
 * Get public stories for feed
 * 
 * @param options - Query options
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 * @returns Array of public stories with creator info
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const stories = await getPublicStories({ limit: 20, offset: 0 });
 * ```
 */
export async function getPublicStories(
  options: StoryQueryOptions = {},
  client?: TypedSupabaseClient
): Promise<Array<StoryRow & { creator_name: string | null; creator_avatar: string | null }>> {
  const supabase = client ?? await createClient();
  return getPublicStoriesOperation(supabase, options);
}

/**
 * Increment view count for a public story
 * 
 * @param storyId - Story ID
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 * @throws {DatabaseError} If update fails
 * 
 * @example
 * ```ts
 * await incrementStoryViews(storyId);
 * ```
 */
export async function incrementStoryViews(
  storyId: string,
  client?: TypedSupabaseClient
): Promise<void> {
  const supabase = client ?? await createClient();
  return incrementStoryViewsOperation(supabase, storyId);
}

/**
 * Toggle story visibility (public/private)
 * 
 * @param storyId - Story ID
 * @param isPublic - Whether to make story public
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 * @returns Updated story
 * @throws {DatabaseError} If update fails
 * @throws {NotFoundError} If story not found
 * 
 * @example
 * ```ts
 * await toggleStoryVisibility(storyId, true);
 * ```
 */
export async function toggleStoryVisibility(
  storyId: string,
  isPublic: boolean,
  client?: TypedSupabaseClient
): Promise<StoryRow> {
  const supabase = client ?? await createClient();
  const userId = await requireServerUserId();
  
  try {
    return await toggleStoryVisibilityOperation(supabase, storyId, isPublic, userId);
  } catch (error) {
    if (error instanceof Error && error.message === 'Story not found') {
      throw new NotFoundError('Story not found', 'story', storyId);
    }
    throw error;
  }
}
