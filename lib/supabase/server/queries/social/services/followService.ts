/**
 * Follow Service
 *
 * Business logic layer for user follow operations.
 * Composes repository functions with business rules.
 */

import {
  checkFollowExists,
  getFollowId,
  createFollow,
  deleteFollow,
  getFollowers,
  getFollowing,
  incrementFollowerCount,
  decrementFollowerCount,
  incrementFollowingCount,
  decrementFollowingCount,
} from '../repositories/followRepository';
import { normalizePaginationOptions } from '../utils';
import type {
  ProfileWithFollowTimestamp,
  SocialPaginationOptions,
} from '../types';

// =============================================================================
// Service Functions
// =============================================================================

/**
 * Toggles follow relationship
 *
 * @param followerId - User ID of the follower
 * @param followingId - User ID of the user being followed
 * @returns true if following, false if unfollowed
 * @throws {DatabaseError} If operation fails
 */
export async function toggleFollow(
  followerId: string,
  followingId: string
): Promise<boolean> {
  // Check if already following
  const followId = await getFollowId(followerId, followingId);

  if (followId) {
    // Unfollow: delete the relationship
    await deleteFollow(followId);

    // Decrement counts
    await decrementFollowerCount(followingId);
    await decrementFollowingCount(followerId);

    return false;
  } else {
    // Follow: create the relationship
    await createFollow(followerId, followingId);

    // Increment counts
    await incrementFollowerCount(followingId);
    await incrementFollowingCount(followerId);

    return true;
  }
}

/**
 * Checks if user is following another user
 *
 * @param followerId - User ID of the follower
 * @param followingId - User ID of the user being followed
 * @returns true if following, false otherwise
 * @throws {DatabaseError} If query fails
 */
export async function isFollowing(
  followerId: string,
  followingId: string
): Promise<boolean> {
  return checkFollowExists(followerId, followingId);
}

/**
 * Gets followers of a user
 *
 * @param userId - User ID
 * @param limit - Maximum number of followers to return
 * @param offset - Number of followers to skip
 * @returns Array of follower profiles
 * @throws {DatabaseError} If query fails
 */
export async function getUserFollowers(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<ProfileWithFollowTimestamp[]> {
  const options = normalizePaginationOptions({ limit, offset });
  return getFollowers(userId, options);
}

/**
 * Gets users that a user is following
 *
 * @param userId - User ID
 * @param limit - Maximum number of users to return
 * @param offset - Number of users to skip
 * @returns Array of followed user profiles
 * @throws {DatabaseError} If query fails
 */
export async function getUserFollowing(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<ProfileWithFollowTimestamp[]> {
  const options = normalizePaginationOptions({ limit, offset });
  return getFollowing(userId, options);
}
