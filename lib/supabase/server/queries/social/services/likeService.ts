/**
 * Like Service
 *
 * Business logic layer for story like operations.
 * Composes repository functions with business rules.
 * Refactored to use toggle service pattern and observability.
 */

import {
  hasUserLikedStory as checkUserLikedStory,
  getLikeId,
  createLike,
  deleteLike,
  incrementLikeCount,
  decrementLikeCount,
  getStoryLikes as getStoryLikesFromRepo,
} from '../repositories/likeRepository';
import type { ProfileRow } from '../types';
import { createObservabilityContext, generateOperationId } from '../core';
import { createRPCService } from '../core/rpcService';
import { SOCIAL_RPC_FUNCTIONS } from '../constants';

// =============================================================================
// Service Functions
// =============================================================================

/**
 * Toggles like on a story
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
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    userId,
    storyId
  );

  const rpcService = createRPCService(context);

  // Check if already liked
  const likeId = await getLikeId(storyId, userId);

  if (likeId) {
    // Unlike: delete the like
    await deleteLike(likeId);

    // Decrement count
    await rpcService.decrement(
      {
        functionName: SOCIAL_RPC_FUNCTIONS.DECREMENT_STORY_LIKES,
        paramName: 'story_id_param',
        resourceType: 'story',
      },
      storyId
    );

    return false;
  } else {
    // Like: create the like
    await createLike(storyId, userId);

    // Increment count
    await rpcService.increment(
      {
        functionName: SOCIAL_RPC_FUNCTIONS.INCREMENT_STORY_LIKES,
        paramName: 'story_id_param',
        resourceType: 'story',
      },
      storyId
    );

    return true;
  }
}

/**
 * Checks if user has liked a story
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns true if user has liked the story, false otherwise
 * @throws {DatabaseError} If query fails
 */
export async function hasUserLikedStory(
  storyId: string,
  userId: string
): Promise<boolean> {
  return checkUserLikedStory(storyId, userId);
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
  return getStoryLikesFromRepo(storyId, limit);
}
