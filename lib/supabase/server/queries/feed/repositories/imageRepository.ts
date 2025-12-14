/**
 * Image Repository
 *
 * Data access layer for image-related feed queries.
 * Handles both optimized RPC calls and fallback direct queries.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import { FEED_DEFAULTS, RPC_FUNCTIONS } from '../constants';
import { IMAGE_WITH_PROFILE_SELECT } from '../types';
import type { FeedOptions, RawImageWithProfile, RpcImageResult } from '../types';
import { normalizeFeedOptions, calculateQueryRange, isRpcNotFoundError } from '../utils';

// =============================================================================
// RPC-Based Queries (Optimized)
// =============================================================================

/**
 * Fetches trending images using optimized RPC function
 *
 * @param options - Query options
 * @returns Array of images from RPC or null if function unavailable
 */
export async function fetchTrendingImagesRpc(
  options: FeedOptions = {}
): Promise<RpcImageResult[] | null> {
  const supabase = await createClient();
  const { limit, offset } = normalizeFeedOptions(options);

  // Type assertion needed - these RPC functions may not be in generated types
  const { data, error } = await (supabase.rpc as any)(RPC_FUNCTIONS.TRENDING_IMAGES, {
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    if (isRpcNotFoundError(error)) {
      return null; // Signal to use fallback
    }
    throw handleDatabaseError(error);
  }

  return (data ?? []) as RpcImageResult[];
}

/**
 * Fetches following images using optimized RPC function
 *
 * @param userId - Current user ID
 * @param options - Query options
 * @returns Array of images from RPC or null if function unavailable
 */
export async function fetchFollowingImagesRpc(
  userId: string,
  options: FeedOptions = {}
): Promise<RpcImageResult[] | null> {
  const supabase = await createClient();
  const { limit, offset } = normalizeFeedOptions(options);

  // Type assertion needed - these RPC functions may not be in generated types
  const { data, error } = await (supabase.rpc as any)(RPC_FUNCTIONS.FOLLOWING_IMAGES, {
    p_user_id: userId,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    if (isRpcNotFoundError(error)) {
      return null; // Signal to use fallback
    }
    throw handleDatabaseError(error);
  }

  return (data ?? []) as RpcImageResult[];
}

// =============================================================================
// Direct Queries (Fallback)
// =============================================================================

/**
 * Fetches images with direct query (fallback when RPC unavailable)
 *
 * @param options - Query options
 * @returns Array of raw images with profiles
 */
export async function fetchImagesDirectly(
  options: FeedOptions = {}
): Promise<RawImageWithProfile[]> {
  const supabase = await createClient();
  const { limit, offset } = normalizeFeedOptions(options);
  const [start, end] = calculateQueryRange(offset, limit);

  const { data, error } = await (supabase as any)
    .from('image_generations')
    .select(IMAGE_WITH_PROFILE_SELECT)
    .order('created_at', { ascending: false })
    .range(start, end);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data ?? []) as RawImageWithProfile[];
}

/**
 * Fetches images from specific users
 *
 * @param userIds - Array of user IDs
 * @param options - Query options
 * @returns Array of raw images with profiles
 */
export async function fetchImagesByUserIds(
  userIds: string[],
  options: FeedOptions = {}
): Promise<RawImageWithProfile[]> {
  if (userIds.length === 0) {
    return [];
  }

  const supabase = await createClient();
  const { limit, offset } = normalizeFeedOptions(options);
  const [start, end] = calculateQueryRange(offset, limit);

  const { data, error } = await (supabase as any)
    .from('image_generations')
    .select(IMAGE_WITH_PROFILE_SELECT)
    .in('user_id', userIds)
    .order('created_at', { ascending: false })
    .range(start, end);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data ?? []) as RawImageWithProfile[];
}

// =============================================================================
// Combined Strategies
// =============================================================================

/**
 * Fetches trending images with automatic RPC/fallback strategy
 *
 * @param options - Query options
 * @returns Array of raw images with profiles
 */
export async function fetchTrendingImages(
  options: FeedOptions = {}
): Promise<RawImageWithProfile[] | RpcImageResult[]> {
  // Try RPC first
  const rpcResult = await fetchTrendingImagesRpc(options);
  if (rpcResult !== null) {
    return rpcResult;
  }

  // Fall back to direct query
  return fetchImagesDirectly(options);
}

/**
 * Fetches following images with automatic RPC/fallback strategy
 *
 * @param userId - Current user ID
 * @param options - Query options
 * @returns Array of raw images with profiles
 */
export async function fetchFollowingImages(
  userId: string,
  options: FeedOptions = {}
): Promise<RawImageWithProfile[] | RpcImageResult[]> {
  // Try RPC first
  const rpcResult = await fetchFollowingImagesRpc(userId, options);
  if (rpcResult !== null) {
    return rpcResult;
  }

  // Fall back: need to get following IDs first
  const { fetchFollowingIds } = await import('./followRepository');
  const followingIds = await fetchFollowingIds(userId);

  if (followingIds.length === 0) {
    return [];
  }

  return fetchImagesByUserIds(followingIds, options);
}
