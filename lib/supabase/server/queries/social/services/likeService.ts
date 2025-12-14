/**
 * Like Service
 *
 * Business logic layer for story like operations.
 * Composes repository functions with business rules.
 */

import {
  hasStoryLikes,
  incrementLikeCount,
  decrementLikeCount,
  getStoryLikes as getStoryLikesFromRepo,
} from '../repositories/likeRepository';
import type { ProfileRow } from '../types';

// =============================================================================
// Service Functions
// =============================================================================

/**
 * Toggles like on a story
 *
 * Note: story_likes table was removed in migration 009. This function
 * now updates the like_count directly on the stories table using a
 * simple heuristic based on current count.
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns true if liked, false if unliked
 * @throws {DatabaseError} If operation fails
 */
export async function toggleStoryLike(
  storyId: string,
  userId: string
): Promise<boolean> {
  // Check current like status using heuristic
  const isLiked = await hasStoryLikes(storyId);

  if (isLiked) {
    // Decrement like count
    await decrementLikeCount(storyId);
    return false;
  } else {
    // Increment like count
    await incrementLikeCount(storyId);
    return true;
  }
}

/**
 * Checks if user has liked a story
 *
 * Note: story_likes table was removed in migration 009. This function
 * returns false as we can no longer track individual user likes.
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns false (table doesn't exist, can't track individual likes)
 */
export async function hasUserLikedStory(
  storyId: string,
  userId: string
): Promise<boolean> {
  // story_likes table doesn't exist, so we can't track individual likes
  // Return false as a safe default
  return false;
}

/**
 * Gets users who liked a story
 *
 * Note: story_likes table was removed in migration 009. This function
 * returns an empty array as we can no longer track individual likes.
 *
 * @param storyId - Story ID
 * @param limit - Maximum number of users to return
 * @returns Empty array (table doesn't exist)
 */
export async function getStoryLikes(
  storyId: string,
  limit: number = 50
): Promise<Array<ProfileRow & { liked_at: string }>> {
  return getStoryLikesFromRepo(storyId, limit);
}
