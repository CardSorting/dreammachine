/**
 * Follow Repository
 *
 * Data access layer for user follow operations.
 * Handles all database queries related to user follows.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError, DatabaseError } from '../../../../errors';
import {
  incrementUserFollowers,
  decrementUserFollowers,
  incrementUserFollowing,
  decrementUserFollowing,
  checkRelationshipExists,
} from '../utils';
import {
  FOLLOW_WITH_FOLLOWER_SELECT,
  FOLLOW_WITH_FOLLOWING_SELECT,
  type ProfileWithFollowTimestamp,
  type NormalizedPaginationOptions,
} from '../types';
import { normalizePaginationOptions, calculateQueryRange } from '../utils';

// =============================================================================
// Repository Functions
// =============================================================================

/**
 * Checks if a follow relationship exists
 *
 * @param followerId - User ID of the follower
 * @param followingId - User ID of the user being followed
 * @returns true if following, false otherwise
 * @throws {DatabaseError} If query fails
 */
export async function checkFollowExists(
  followerId: string,
  followingId: string
): Promise<boolean> {
  const result = await checkRelationshipExists('user_follows', {
    follower_id: followerId,
    following_id: followingId,
  });
  return result.exists;
}

/**
 * Gets the follow relationship ID if it exists
 *
 * @param followerId - User ID of the follower
 * @param followingId - User ID of the user being followed
 * @returns Follow relationship ID, or null if not found
 * @throws {DatabaseError} If query fails
 */
export async function getFollowId(
  followerId: string,
  followingId: string
): Promise<string | null> {
  const result = await checkRelationshipExists('user_follows', {
    follower_id: followerId,
    following_id: followingId,
  });
  return result.id;
}

/**
 * Creates a follow relationship
 *
 * @param followerId - User ID of the follower
 * @param followingId - User ID of the user being followed
 * @throws {DatabaseError} If creation fails
 */
export async function createFollow(
  followerId: string,
  followingId: string
): Promise<void> {
  if (followerId === followingId) {
    throw new DatabaseError('Cannot follow yourself');
  }

  const supabase = await createClient();

  const { error } = await supabase.from('user_follows').insert({
    follower_id: followerId,
    following_id: followingId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Deletes a follow relationship
 *
 * @param followId - Follow relationship ID
 * @throws {DatabaseError} If deletion fails
 */
export async function deleteFollow(followId: string): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from('user_follows').delete().eq('id', followId);

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Gets followers of a user
 *
 * @param userId - User ID
 * @param options - Pagination options
 * @returns Array of follower profiles with follow timestamp
 * @throws {DatabaseError} If query fails
 */
export async function getFollowers(
  userId: string,
  options: NormalizedPaginationOptions
): Promise<ProfileWithFollowTimestamp[]> {
  const supabase = await createClient();
  const [start, end] = calculateQueryRange(options.offset, options.limit);

  const { data, error } = await supabase
    .from('user_follows')
    .select(FOLLOW_WITH_FOLLOWER_SELECT)
    .eq('following_id', userId)
    .order('created_at', { ascending: false })
    .range(start, end);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data || []).map((follow: any) => ({
    ...follow.profiles,
    followed_at: follow.created_at,
  })) as ProfileWithFollowTimestamp[];
}

/**
 * Gets users that a user is following
 *
 * @param userId - User ID
 * @param options - Pagination options
 * @returns Array of followed user profiles with follow timestamp
 * @throws {DatabaseError} If query fails
 */
export async function getFollowing(
  userId: string,
  options: NormalizedPaginationOptions
): Promise<ProfileWithFollowTimestamp[]> {
  const supabase = await createClient();
  const [start, end] = calculateQueryRange(options.offset, options.limit);

  const { data, error } = await supabase
    .from('user_follows')
    .select(FOLLOW_WITH_FOLLOWING_SELECT)
    .eq('follower_id', userId)
    .order('created_at', { ascending: false })
    .range(start, end);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data || []).map((follow: any) => ({
    ...follow.profiles,
    followed_at: follow.created_at,
  })) as ProfileWithFollowTimestamp[];
}

/**
 * Increments follower count for a user
 *
 * @param userId - User ID
 * @throws {DatabaseError} If operation fails
 */
export async function incrementFollowerCount(userId: string): Promise<void> {
  await incrementUserFollowers(userId);
}

/**
 * Decrements follower count for a user
 *
 * @param userId - User ID
 * @throws {DatabaseError} If operation fails
 */
export async function decrementFollowerCount(userId: string): Promise<void> {
  await decrementUserFollowers(userId);
}

/**
 * Increments following count for a user
 *
 * @param userId - User ID
 * @throws {DatabaseError} If operation fails
 */
export async function incrementFollowingCount(userId: string): Promise<void> {
  await incrementUserFollowing(userId);
}

/**
 * Decrements following count for a user
 *
 * @param userId - User ID
 * @throws {DatabaseError} If operation fails
 */
export async function decrementFollowingCount(userId: string): Promise<void> {
  await decrementUserFollowing(userId);
}
