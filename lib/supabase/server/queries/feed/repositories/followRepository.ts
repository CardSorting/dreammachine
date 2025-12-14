/**
 * Follow Repository
 *
 * Data access layer for user follow relationship queries.
 * Provides efficient access to follow graph data.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';

// =============================================================================
// Types
// =============================================================================

interface FollowRelationship {
  follower_id: string;
  following_id: string;
}

// =============================================================================
// Repository Functions
// =============================================================================

/**
 * Fetches IDs of users that a user follows
 *
 * @param userId - The user whose following list to fetch
 * @returns Array of user IDs being followed
 */
export async function fetchFollowingIds(userId: string): Promise<string[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('user_follows')
    .select('following_id')
    .eq('follower_id', userId);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data ?? []).map((f) => f.following_id);
}

/**
 * Fetches IDs of users who follow a user
 *
 * @param userId - The user whose followers to fetch
 * @returns Array of follower user IDs
 */
export async function fetchFollowerIds(userId: string): Promise<string[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('user_follows')
    .select('follower_id')
    .eq('following_id', userId);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data ?? []).map((f) => f.follower_id);
}

/**
 * Checks if a user follows another user
 *
 * @param followerId - The potential follower
 * @param followingId - The user potentially being followed
 * @returns true if the relationship exists
 */
export async function isFollowing(
  followerId: string,
  followingId: string
): Promise<boolean> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('user_follows')
    .select('following_id')
    .eq('follower_id', followerId)
    .eq('following_id', followingId)
    .maybeSingle();

  if (error) {
    throw handleDatabaseError(error);
  }

  return data !== null;
}

/**
 * Gets follow relationship data for a user
 *
 * @param userId - User to get relationships for
 * @returns Object with following and follower IDs
 */
export async function fetchFollowRelationships(userId: string): Promise<{
  followingIds: string[];
  followerIds: string[];
}> {
  // Fetch both in parallel
  const [followingIds, followerIds] = await Promise.all([
    fetchFollowingIds(userId),
    fetchFollowerIds(userId),
  ]);

  return { followingIds, followerIds };
}

/**
 * Gets exclusion list for discovery feed (users to exclude)
 *
 * @param userId - Current user ID
 * @returns Array of user IDs to exclude (followed users + self)
 */
export async function getDiscoveryExclusionIds(userId: string): Promise<string[]> {
  const followingIds = await fetchFollowingIds(userId);
  return [...followingIds, userId];
}
