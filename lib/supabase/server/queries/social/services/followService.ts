/**
 * Follow Service
 *
 * Business logic layer for user follow operations.
 * Refactored to use toggle service pattern and observability.
 */

import {
  FollowRepository,
  getFollowers,
  getFollowing,
} from '../repositories/followRepository';
import { normalizePaginationOptions } from '../utils';
import type {
  ProfileWithFollowTimestamp,
  SocialPaginationOptions,
} from '../types';
import { createToggleService, createObservabilityContext, generateOperationId, createRPCService } from '../core';
import { SOCIAL_RPC_FUNCTIONS } from '../constants';

// =============================================================================
// Service Functions (Refactored)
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
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    followerId,
    followingId
  );

  const repository = new FollowRepository(context);
  const rpcService = createRPCService(context);

  const toggleService = createToggleService(repository, context, {
    increment: async (resourceId: string) => {
      // Increment follower count for the user being followed
      await rpcService.increment(
        {
          functionName: SOCIAL_RPC_FUNCTIONS.INCREMENT_USER_FOLLOWERS,
          paramName: 'user_id_param',
          resourceType: 'user',
        },
        resourceId
      );
      // Increment following count for the follower
      await rpcService.increment(
        {
          functionName: SOCIAL_RPC_FUNCTIONS.INCREMENT_USER_FOLLOWING,
          paramName: 'user_id_param',
          resourceType: 'user',
        },
        followerId
      );
    },
    decrement: async (resourceId: string) => {
      // Decrement follower count for the user being followed
      await rpcService.decrement(
        {
          functionName: SOCIAL_RPC_FUNCTIONS.DECREMENT_USER_FOLLOWERS,
          paramName: 'user_id_param',
          resourceType: 'user',
        },
        resourceId
      );
      // Decrement following count for the follower
      await rpcService.decrement(
        {
          functionName: SOCIAL_RPC_FUNCTIONS.DECREMENT_USER_FOLLOWING,
          paramName: 'user_id_param',
          resourceType: 'user',
        },
        followerId
      );
    },
    getResourceId: (conditions: Record<string, unknown>) => {
      return conditions.following_id as string;
    },
  });

  return toggleService.toggle({
    follower_id: followerId,
    following_id: followingId,
  });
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
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    followerId,
    followingId
  );

  const repository = new FollowRepository(context);
  const toggleService = createToggleService(repository, context);

  return toggleService.exists({
    follower_id: followerId,
    following_id: followingId,
  });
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
