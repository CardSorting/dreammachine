/**
 * Bookmark Service
 *
 * Business logic layer for story bookmark operations.
 * Refactored to use toggle service pattern and observability.
 */

import {
  BookmarkRepository,
  getBookmarks,
} from '../repositories/bookmarkRepository';
import { normalizePaginationOptions } from '../utils';
import type { BookmarkWithStory, SocialPaginationOptions } from '../types';
import { createToggleService, createObservabilityContext, generateOperationId, createRPCService } from '../core';
import { SOCIAL_RPC_FUNCTIONS } from '../constants';

// =============================================================================
// Service Functions (Refactored)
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
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    userId,
    storyId
  );

  const repository = new BookmarkRepository(context);
  const rpcService = createRPCService(context);

  const toggleService = createToggleService(repository, context, {
    increment: async (resourceId: string) => {
      await rpcService.increment(
        {
          functionName: SOCIAL_RPC_FUNCTIONS.INCREMENT_STORY_BOOKMARKS,
          paramName: 'story_id_param',
          resourceType: 'story',
        },
        resourceId
      );
    },
    decrement: async (resourceId: string) => {
      await rpcService.decrement(
        {
          functionName: SOCIAL_RPC_FUNCTIONS.DECREMENT_STORY_BOOKMARKS,
          paramName: 'story_id_param',
          resourceType: 'story',
        },
        resourceId
      );
    },
    getResourceId: (conditions: Record<string, unknown>) => {
      return conditions.story_id as string;
    },
  });

  return toggleService.toggle({
    story_id: storyId,
    user_id: userId,
  });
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
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    userId,
    storyId
  );

  const repository = new BookmarkRepository(context);
  const toggleService = createToggleService(repository, context);

  return toggleService.exists({
    story_id: storyId,
    user_id: userId,
  });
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
