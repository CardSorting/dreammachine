/**
 * Like Repository
 *
 * Data access layer for story like operations.
 * Handles all database queries related to story likes.
 *
 * Note: story_likes table was removed in migration 009. This repository
 * provides compatibility functions that work with the current schema.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import { incrementStoryLikes, decrementStoryLikes } from '../utils';
import type { ProfileRow } from '../types';

// =============================================================================
// Repository Functions
// =============================================================================

/**
 * Gets the current like count for a story
 *
 * @param storyId - Story ID
 * @returns Current like count
 * @throws {DatabaseError} If query fails
 */
export async function getStoryLikeCount(storyId: string): Promise<number> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('stories')
    .select('like_count')
    .eq('id', storyId)
    .single();

  if (error) {
    throw handleDatabaseError(error);
  }

  return data?.like_count ?? 0;
}

/**
 * Checks if a story has any likes (for toggle logic)
 *
 * @param storyId - Story ID
 * @returns true if story has likes, false otherwise
 * @throws {DatabaseError} If query fails
 */
export async function hasStoryLikes(storyId: string): Promise<boolean> {
  const count = await getStoryLikeCount(storyId);
  return count > 0;
}

/**
 * Increments story like count
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If operation fails
 */
export async function incrementLikeCount(storyId: string): Promise<void> {
  await incrementStoryLikes(storyId);
}

/**
 * Decrements story like count
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If operation fails
 */
export async function decrementLikeCount(storyId: string): Promise<void> {
  await decrementStoryLikes(storyId);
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
  // story_likes table doesn't exist, so we can't retrieve individual likes
  // Return empty array as a safe default
  return [];
}
