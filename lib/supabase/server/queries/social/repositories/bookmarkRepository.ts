/**
 * Bookmark Repository
 *
 * Data access layer for story bookmark operations.
 * Handles all database queries related to story bookmarks.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import {
  incrementStoryBookmarks,
  decrementStoryBookmarks,
  checkRelationshipExists,
} from '../utils';
import {
  BOOKMARK_WITH_STORY_SELECT,
  type BookmarkWithStory,
  type NormalizedPaginationOptions,
} from '../types';
import { normalizePaginationOptions, calculateQueryRange } from '../utils';

// =============================================================================
// Repository Functions
// =============================================================================

/**
 * Checks if a bookmark exists
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns true if bookmarked, false otherwise
 * @throws {DatabaseError} If query fails
 */
export async function checkBookmarkExists(
  storyId: string,
  userId: string
): Promise<boolean> {
  const result = await checkRelationshipExists('story_bookmarks', {
    story_id: storyId,
    user_id: userId,
  });
  return result.exists;
}

/**
 * Gets the bookmark ID if it exists
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns Bookmark ID, or null if not found
 * @throws {DatabaseError} If query fails
 */
export async function getBookmarkId(
  storyId: string,
  userId: string
): Promise<string | null> {
  const result = await checkRelationshipExists('story_bookmarks', {
    story_id: storyId,
    user_id: userId,
  });
  return result.id;
}

/**
 * Creates a bookmark
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @throws {DatabaseError} If creation fails
 */
export async function createBookmark(storyId: string, userId: string): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from('story_bookmarks').insert({
    story_id: storyId,
    user_id: userId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Deletes a bookmark
 *
 * @param bookmarkId - Bookmark ID
 * @throws {DatabaseError} If deletion fails
 */
export async function deleteBookmark(bookmarkId: string): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from('story_bookmarks').delete().eq('id', bookmarkId);

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Gets bookmarked stories for a user
 *
 * @param userId - User ID
 * @param options - Pagination options
 * @returns Array of bookmarks with story information
 * @throws {DatabaseError} If query fails
 */
export async function getBookmarks(
  userId: string,
  options: NormalizedPaginationOptions
): Promise<BookmarkWithStory[]> {
  const supabase = await createClient();
  const [start, end] = calculateQueryRange(options.offset, options.limit);

  const { data, error } = await supabase
    .from('story_bookmarks')
    .select(BOOKMARK_WITH_STORY_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(start, end);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data || []).map((bookmark: any) => ({
    ...bookmark,
    story: bookmark.stories,
  })) as BookmarkWithStory[];
}

/**
 * Increments bookmark count for a story
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If operation fails
 */
export async function incrementBookmarkCount(storyId: string): Promise<void> {
  await incrementStoryBookmarks(storyId);
}

/**
 * Decrements bookmark count for a story
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If operation fails
 */
export async function decrementBookmarkCount(storyId: string): Promise<void> {
  await decrementStoryBookmarks(storyId);
}
