/**
 * Reusable query builders for stories
 * 
 * This module provides type-safe query builders for common story operations.
 * All queries respect Row Level Security (RLS) policies.
 */

import { createClient } from '../../server';
import { requireServerUserId } from '../../auth/server';
import { DatabaseError, NotFoundError, handleDatabaseError } from '../../errors';
import type {
  StoryRow,
  StoryInsert,
  StoryUpdate,
  StoryPageRow,
  StoryPageInsert,
  StoryQueryOptions,
  StoryWithPagesResult,
} from '../../shared/types';

/**
 * Get all stories for the authenticated user
 * 
 * @param options - Query options
 * @param options.limit - Maximum number of stories to return
 * @param options.offset - Number of stories to skip
 * @param options.orderBy - Field to order by (default: 'created_at')
 * @param options.orderDirection - Order direction (default: 'desc')
 * @returns Array of stories with their page counts
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const stories = await getStories({ limit: 10, offset: 0 });
 * ```
 */
export async function getStories(options: StoryQueryOptions = {}): Promise<StoryRow[]> {
  const supabase = await createClient();
  const userId = await requireServerUserId();

  const {
    limit = 20,
    offset = 0,
    orderBy = 'created_at',
    orderDirection = 'desc',
  } = options;

  const query = supabase
    .from('stories')
    .select('*')
    .eq('user_id', userId)
    .order(orderBy, { ascending: orderDirection === 'asc' })
    .range(offset, offset + limit - 1);

  const { data, error } = await query;

  if (error) {
    throw handleDatabaseError(error);
  }

  return data || [];
}

/**
 * Get a single story by ID
 * 
 * @param storyId - Story ID
 * @param allowPublic - If true, allows fetching public stories without auth
 * @returns Story with all pages, or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const story = await getStoryById(storyId);
 * ```
 */
export async function getStoryById(storyId: string, allowPublic: boolean = false): Promise<StoryWithPagesResult | null> {
  const supabase = await createClient();
  
  // Build query - RLS policies will handle access control
  let query = supabase
    .from('stories')
    .select('*')
    .eq('id', storyId);

  if (allowPublic) {
    // For public access, RLS will allow if story is public OR user owns it
    // No need to filter here - RLS handles it
    // If user is not authenticated, RLS will only show public stories
    // If user is authenticated, RLS will show public stories OR their own stories
  } else {
    // Require auth and ownership - RLS will enforce this
    const userId = await requireServerUserId();
    query = query.eq('user_id', userId);
  }

  const { data: story, error: storyError } = await query.single();

  if (storyError) {
    if (storyError.code === 'PGRST116') {
      return null; // Not found
    }
    throw handleDatabaseError(storyError);
  }

  if (!story) {
    return null;
  }

  // Get pages - pages are accessible if story is accessible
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

/**
 * Create a new story
 * 
 * @param storyData - Story data to insert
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
  storyData: Omit<StoryInsert, 'user_id' | 'created_at' | 'updated_at'>
): Promise<StoryRow> {
  const supabase = await createClient();
  const userId = await requireServerUserId();

  const { data, error } = await supabase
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
    throw new DatabaseError('Failed to create story');
  }

  return data;
}

/**
 * Update an existing story
 * 
 * @param storyId - Story ID
 * @param updates - Story updates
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
  updates: StoryUpdate
): Promise<StoryRow> {
  const supabase = await createClient();
  const userId = await requireServerUserId();

  const { data, error } = await supabase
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
    throw new NotFoundError('Story not found', 'story', storyId);
  }

  return data;
}

/**
 * Delete a story
 * 
 * @param storyId - Story ID
 * @throws {DatabaseError} If deletion fails
 * @throws {NotFoundError} If story not found
 * 
 * @example
 * ```ts
 * await deleteStory(storyId);
 * ```
 */
export async function deleteStory(storyId: string): Promise<void> {
  const supabase = await createClient();
  const userId = await requireServerUserId();

  const { error } = await supabase
    .from('stories')
    .delete()
    .eq('id', storyId)
    .eq('user_id', userId);

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Create story pages
 * 
 * @param storyId - Story ID
 * @param pages - Array of page data
 * @returns Created pages
 * @throws {DatabaseError} If creation fails
 * 
 * @example
 * ```ts
 * const pages = await createStoryPages(storyId, [
 *   { page_number: 1, narration: '...', image_prompt: '...' },
 * ]);
 * ```
 */
export async function createStoryPages(
  storyId: string,
  pages: Omit<StoryPageInsert, 'story_id' | 'created_at'>[]
): Promise<StoryPageRow[]> {
  const supabase = await createClient();
  const userId = await requireServerUserId();

  // Verify user owns the story
  const { data: story } = await supabase
    .from('stories')
    .select('id')
    .eq('id', storyId)
    .eq('user_id', userId)
    .single();

  if (!story) {
    throw new NotFoundError('Story not found', 'story', storyId);
  }

  const { data, error } = await supabase
    .from('story_pages')
    .insert(pages.map((page) => ({ ...page, story_id: storyId })))
    .select();

  if (error) {
    throw handleDatabaseError(error);
  }

  return data || [];
}

/**
 * Update story pages (replaces all pages)
 * 
 * @param storyId - Story ID
 * @param pages - Array of page data
 * @returns Updated pages
 * @throws {DatabaseError} If update fails
 * 
 * @example
 * ```ts
 * const pages = await updateStoryPages(storyId, [
 *   { page_number: 1, narration: '...', image_prompt: '...' },
 * ]);
 * ```
 */
export async function updateStoryPages(
  storyId: string,
  pages: Omit<StoryPageInsert, 'story_id' | 'created_at'>[]
): Promise<StoryPageRow[]> {
  const supabase = await createClient();
  const userId = await requireServerUserId();

  // Verify user owns the story
  const { data: story } = await supabase
    .from('stories')
    .select('id')
    .eq('id', storyId)
    .eq('user_id', userId)
    .single();

  if (!story) {
    throw new NotFoundError('Story not found', 'story', storyId);
  }

  // Delete existing pages
  const { error: deleteError } = await supabase
    .from('story_pages')
    .delete()
    .eq('story_id', storyId);

  if (deleteError) {
    throw handleDatabaseError(deleteError);
  }

  // Insert new pages
  const { data, error } = await supabase
    .from('story_pages')
    .insert(pages.map((page) => ({ ...page, story_id: storyId })))
    .select();

  if (error) {
    throw handleDatabaseError(error);
  }

  return data || [];
}

/**
 * Update a single story page's image data
 * 
 * @param storyId - Story ID
 * @param pageNumber - Page number
 * @param imageData - Image URL or data
 * @throws {DatabaseError} If update fails
 * @throws {NotFoundError} If story or page not found
 * 
 * @example
 * ```ts
 * await updateStoryPageImage(storyId, 1, 'https://example.com/image.png');
 * ```
 */
export async function updateStoryPageImage(
  storyId: string,
  pageNumber: number,
  imageData: string
): Promise<void> {
  const supabase = await createClient();
  const userId = await requireServerUserId();

  // Verify user owns the story
  const { data: story } = await supabase
    .from('stories')
    .select('id')
    .eq('id', storyId)
    .eq('user_id', userId)
    .single();

  if (!story) {
    throw new NotFoundError('Story not found', 'story', storyId);
  }

  const { error } = await supabase
    .from('story_pages')
    .update({ image_data: imageData })
    .eq('story_id', storyId)
    .eq('page_number', pageNumber);

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Get public stories for gallery/discovery
 * 
 * @param options - Query options
 * @returns Array of public stories with creator info
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const stories = await getPublicStories({ limit: 20, offset: 0 });
 * ```
 */
export async function getPublicStories(options: StoryQueryOptions = {}): Promise<Array<StoryRow & { creator_name: string | null; creator_avatar: string | null }>> {
  const supabase = await createClient();

  const {
    limit = 20,
    offset = 0,
    orderBy = 'created_at',
    orderDirection = 'desc',
  } = options;

  const query = supabase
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

  const { data, error } = await query;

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
 * Increment view count for a public story
 * 
 * @param storyId - Story ID
 * @throws {DatabaseError} If update fails
 * 
 * @example
 * ```ts
 * await incrementStoryViews(storyId);
 * ```
 */
export async function incrementStoryViews(storyId: string): Promise<void> {
  const supabase = await createClient();

  // Use the database function for atomic increment
  const { error } = await supabase.rpc('increment_story_views', {
    story_id_param: storyId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Toggle story visibility (public/private)
 * 
 * @param storyId - Story ID
 * @param isPublic - Whether to make story public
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
  isPublic: boolean
): Promise<StoryRow> {
  const supabase = await createClient();
  const userId = await requireServerUserId();

  const { data, error } = await supabase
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
    throw new NotFoundError('Story not found', 'story', storyId);
  }

  return data;
}

