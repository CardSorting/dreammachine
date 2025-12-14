/**
 * Like Repository
 *
 * Data access layer for story like operations.
 * Handles all database queries related to story likes.
 *
 * Note: story_likes table was restored in migration 014 after being
 * incorrectly dropped in migration 009.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import { incrementStoryLikes, decrementStoryLikes, checkRelationshipExists } from '../utils';
import type { ProfileRow } from '../types';
import { buildPaginatedQuery, transformProfileJoin } from '../core/queryBuilder';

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
 * Checks if a user has liked a story
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns true if user has liked the story, false otherwise
 * @throws {DatabaseError} If query fails
 */
export async function hasUserLikedStory(storyId: string, userId: string): Promise<boolean> {
  const result = await checkRelationshipExists('story_likes' as any, {
    story_id: storyId,
    user_id: userId,
  });
  return result.exists;
}

/**
 * Checks if a story has any likes (for toggle logic)
 * Uses the like_count from stories table for quick check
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
 * Gets the like ID if it exists
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns Like ID, or null if not found
 * @throws {DatabaseError} If query fails
 */
export async function getLikeId(storyId: string, userId: string): Promise<string | null> {
  const result = await checkRelationshipExists('story_likes' as any, {
    story_id: storyId,
    user_id: userId,
  });
  return result.id;
}

/**
 * Creates a like
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @throws {DatabaseError} If creation fails
 */
export async function createLike(storyId: string, userId: string): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from('story_likes').insert({
    story_id: storyId,
    user_id: userId,
  } as any);

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Deletes a like
 *
 * @param likeId - Like ID
 * @throws {DatabaseError} If deletion fails
 */
export async function deleteLike(likeId: string): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from('story_likes').delete().eq('id', likeId);

  if (error) {
    throw handleDatabaseError(error);
  }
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
 * @param storyId - Story ID
 * @param limit - Maximum number of users to return
 * @returns Array of user profiles who liked the story
 * @throws {DatabaseError} If query fails
 */
export async function getStoryLikes(
  storyId: string,
  limit: number = 50
): Promise<Array<ProfileRow & { liked_at: string }>> {
  const supabase = await createClient();

  const query = supabase
    .from('story_likes')
    .select(`
      created_at,
      profiles!story_likes_user_id_fkey (
        id,
        email,
        full_name,
        username,
        avatar_url,
        bio,
        follower_count,
        following_count,
        story_count,
        created_at,
        updated_at
      )
    `)
    .eq('story_id', storyId);

  const builtQuery = buildPaginatedQuery(query, {
    pagination: { limit, offset: 0 },
    orderBy: { column: 'created_at', ascending: false },
  });

  const { data, error } = await builtQuery;

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data || []).map((like: any) => ({
    ...like.profiles,
    liked_at: like.created_at,
  })) as Array<ProfileRow & { liked_at: string }>;
}
