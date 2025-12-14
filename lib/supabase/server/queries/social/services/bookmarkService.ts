/**
 * Bookmark Service
 *
 * Business logic layer for story bookmark operations.
 * Composes repository functions with business rules.
 */

import {
  checkBookmarkExists,
  getBookmarkId,
  createBookmark,
  deleteBookmark,
  getBookmarks,
  incrementBookmarkCount,
  decrementBookmarkCount,
} from '../repositories/bookmarkRepository';
import { normalizePaginationOptions } from '../utils';
import type { BookmarkWithStory, SocialPaginationOptions } from '../types';

// =============================================================================
// Service Functions
// =============================================================================

/**
 * Toggles bookmark on a story
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns true if bookmarked, false if unbookmarked
 * @throws {DatabaseError} If operation fails
 */
export async function toggleStoryBookmark(
  storyId: string,
  userId: string
): Promise<boolean> {
  // Check if already bookmarked
  const bookmarkId = await getBookmarkId(storyId, userId);

  if (bookmarkId) {
    // Unbookmark: delete the bookmark
    await deleteBookmark(bookmarkId);

    // Decrement count
    await decrementBookmarkCount(storyId);

    return false;
  } else {
    // Bookmark: create the bookmark
    await createBookmark(storyId, userId);

    // Increment count
    await incrementBookmarkCount(storyId);

    return true;
  }
}

/**
 * Checks if user has bookmarked a story
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns true if bookmarked, false otherwise
 * @throws {DatabaseError} If query fails
 */
export async function hasUserBookmarkedStory(
  storyId: string,
  userId: string
): Promise<boolean> {
  return checkBookmarkExists(storyId, userId);
}

/**
 * Gets bookmarked stories for a user
 *
 * @param userId - User ID
 * @param limit - Maximum number of stories to return
 * @param offset - Number of stories to skip
 * @returns Array of bookmarked stories
 * @throws {DatabaseError} If query fails
 */
export async function getUserBookmarks(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<BookmarkWithStory[]> {
  const options = normalizePaginationOptions({ limit, offset });
  return getBookmarks(userId, options);
}
