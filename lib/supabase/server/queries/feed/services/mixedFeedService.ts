/**
 * Mixed Feed Service
 *
 * Business logic layer for mixed content feeds (stories + images).
 * Provides optimized RPC-based fetching with fallback composition.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import { RPC_FUNCTIONS, MIXED_FEED_WEIGHTS } from '../constants';
import { mapMixedFeedItems } from '../mappers';
import { normalizeFeedOptions, isRpcNotFoundError, sortByCreationDate } from '../utils';
import { getForYouFeed } from './storyFeedService';
import { getTrendingImagePosts } from './imageFeedService';
import type {
  FeedOptions,
  FeedStory,
  FeedImagePost,
  RpcMixedFeedItem,
  MixedFeedItem,
} from '../types';

// =============================================================================
// RPC-Based Mixed Feed
// =============================================================================

/**
 * Fetches mixed feed using optimized RPC function
 *
 * @param userId - Current user ID
 * @param options - Feed options
 * @returns Array of mixed items or null if RPC unavailable
 */
async function fetchMixedFeedRpc(
  userId: string,
  options: FeedOptions = {}
): Promise<Array<FeedStory | (FeedImagePost & { type: 'image' })> | null> {
  const supabase = await createClient();
  const { limit, offset } = normalizeFeedOptions(options);

  // Type assertion needed - these RPC functions may not be in generated types
  const { data, error } = await (supabase.rpc as any)(RPC_FUNCTIONS.MIXED_FEED, {
    p_user_id: userId,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    if (isRpcNotFoundError(error)) {
      return null;
    }
    throw handleDatabaseError(error);
  }

  return mapMixedFeedItems((data ?? []) as RpcMixedFeedItem[]);
}

// =============================================================================
// Fallback Mixed Feed
// =============================================================================

/**
 * Creates mixed feed by composing story and image services
 *
 * Distribution: 50% stories, 50% images
 *
 * @param userId - Current user ID
 * @param options - Feed options
 * @returns Array of mixed feed items
 */
async function getMixedFeedFallback(
  userId: string,
  options: FeedOptions = {}
): Promise<Array<FeedStory | FeedImagePost>> {
  const { limit, offset } = normalizeFeedOptions(options);

  const storyLimit = Math.floor(limit * MIXED_FEED_WEIGHTS.STORIES);
  const imageLimit = limit - storyLimit;

  // Fetch both in parallel
  const [storiesResult, imagesResult] = await Promise.allSettled([
    storyLimit > 0
      ? getForYouFeed(userId, { limit: storyLimit, offset: 0 })
      : Promise.resolve([]),
    imageLimit > 0
      ? getTrendingImagePosts({ limit: imageLimit, offset: 0 })
      : Promise.resolve([]),
  ]);

  const feedItems: Array<FeedStory | FeedImagePost> = [];
  const itemIds = new Set<string>();

  // Add stories
  if (storiesResult.status === 'fulfilled') {
    for (const story of storiesResult.value) {
      const key = `story-${story.id}`;
      if (!itemIds.has(key)) {
        feedItems.push(story);
        itemIds.add(key);
      }
    }
  }

  // Add images
  if (imagesResult.status === 'fulfilled') {
    for (const image of imagesResult.value) {
      if (feedItems.length >= limit) break;
      const key = `image-${image.id}`;
      if (!itemIds.has(key)) {
        feedItems.push(image);
        itemIds.add(key);
      }
    }
  }

  // Sort by creation date
  return sortByCreationDate(feedItems).slice(0, limit);
}

// =============================================================================
// Public Mixed Feed Function
// =============================================================================

/**
 * Gets personalized mixed feed with both stories and images
 *
 * Uses optimized RPC function when available,
 * falling back to composed service calls.
 *
 * @param userId - Current user ID
 * @param options - Feed options
 * @returns Array of mixed feed items (stories and images)
 */
export async function getFeedWithImages(
  userId: string,
  options: FeedOptions = {}
): Promise<Array<FeedStory | FeedImagePost>> {
  // Try RPC first
  const rpcResult = await fetchMixedFeedRpc(userId, options);

  if (rpcResult !== null) {
    return rpcResult;
  }

  // Fallback to composed approach
  return getMixedFeedFallback(userId, options);
}
