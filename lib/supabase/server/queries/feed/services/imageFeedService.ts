/**
 * Image Feed Service
 *
 * Business logic layer for image-based feeds.
 * Handles RPC optimization with automatic fallback.
 */

import {
  fetchTrendingImagesRpc,
  fetchFollowingImagesRpc,
  fetchImagesDirectly,
  fetchImagesByUserIds,
} from '../repositories/imageRepository';
import { fetchFollowingIds } from '../repositories/followRepository';
import {
  mapToFeedImagePost,
  mapToFeedImagePosts,
  mapRpcToFeedImagePost,
  mapRpcToFeedImagePosts,
} from '../mappers';
import { normalizeFeedOptions, isRpcNotFoundError } from '../utils';
import type { FeedOptions, FeedImagePost, RpcImageResult, RawImageWithProfile } from '../types';

// =============================================================================
// Type Guards
// =============================================================================

/**
 * Type guard to check if result is from RPC function
 */
function isRpcResult(
  result: RpcImageResult[] | RawImageWithProfile[]
): result is RpcImageResult[] {
  if (result.length === 0) return false;
  // RPC results have snake_case fields directly, not nested profiles
  return 'creator_name' in result[0] || !('profiles' in result[0]);
}

// =============================================================================
// Public Feed Functions
// =============================================================================

/**
 * Gets trending image posts
 *
 * Uses optimized RPC function with materialized view,
 * falling back to direct query if unavailable.
 *
 * @param options - Feed options
 * @returns Array of trending image posts
 */
export async function getTrendingImagePosts(
  options: FeedOptions = {}
): Promise<FeedImagePost[]> {
  const { limit, offset } = normalizeFeedOptions(options);

  // Try RPC first
  const rpcResult = await fetchTrendingImagesRpc(options);

  if (rpcResult !== null) {
    return mapRpcToFeedImagePosts(rpcResult);
  }

  // Fallback to direct query
  const images = await fetchImagesDirectly(options);
  return mapToFeedImagePosts(images);
}

/**
 * Gets image posts from followed users
 *
 * Uses optimized RPC function with JOIN,
 * falling back to two-step query if unavailable.
 *
 * @param userId - Current user ID
 * @param options - Feed options
 * @returns Array of image posts from followed users
 */
export async function getFollowingImagePosts(
  userId: string,
  options: FeedOptions = {}
): Promise<FeedImagePost[]> {
  // Try RPC first
  const rpcResult = await fetchFollowingImagesRpc(userId, options);

  if (rpcResult !== null) {
    return mapRpcToFeedImagePosts(rpcResult);
  }

  // Fallback: Get following IDs first, then images
  const followingIds = await fetchFollowingIds(userId);

  if (followingIds.length === 0) {
    return [];
  }

  const images = await fetchImagesByUserIds(followingIds, options);
  return mapToFeedImagePosts(images);
}

/**
 * Gets image posts for a specific user's profile
 *
 * @param userId - User ID
 * @param options - Feed options
 * @returns Array of user's image posts
 */
export async function getUserImagePosts(
  userId: string,
  options: FeedOptions = {}
): Promise<FeedImagePost[]> {
  const images = await fetchImagesByUserIds([userId], options);
  return mapToFeedImagePosts(images);
}
