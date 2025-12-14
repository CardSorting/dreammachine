/**
 * Story Feed Service
 *
 * Business logic layer for story-based feeds.
 * Composes repository functions with transformation and scoring logic.
 */

import { FOR_YOU_WEIGHTS } from '../constants';
import {
  fetchPublicStories,
  fetchStoriesByUserIds,
  fetchUserPublicStories,
  fetchStoriesByStyleIds,
  fetchDiscoveryStories,
  fetchFillStories,
  fetchUserLikedStyleIds,
} from '../repositories/storyRepository';
import { fetchFollowingIds, getDiscoveryExclusionIds } from '../repositories/followRepository';
import { mapToFeedStory, mapToFeedStories, mapToFeedStoryWithScore } from '../mappers';
import {
  calculateTrendingScore,
  normalizeFeedOptions,
  createDeduplicator,
  sortByTrendingScore,
  addToFeedWithDedup,
} from '../utils';
import type { FeedOptions, FeedStory, RawStoryWithProfile } from '../types';

// =============================================================================
// Public Feed Functions
// =============================================================================

/**
 * Gets trending stories sorted by engagement score
 *
 * Algorithm: Calculates trending scores in application layer
 * to avoid N+1 database queries.
 *
 * @param options - Feed options
 * @returns Array of trending stories with scores
 */
export async function getTrendingStories(
  options: FeedOptions = {}
): Promise<FeedStory[]> {
  const { limit } = normalizeFeedOptions(options);

  // Fetch extra stories for scoring and filtering
  const stories = await fetchPublicStories(options);

  if (stories.length === 0) {
    return [];
  }

  // Calculate trending scores
  const storiesWithScores = stories.map((story) => {
    const score = calculateTrendingScore(
      story.view_count ?? 0,
      story.like_count ?? 0,
      story.created_at
    );
    return mapToFeedStoryWithScore(story, score);
  });

  // Sort by trending score and return top results
  const sorted = sortByTrendingScore(storiesWithScores);
  return sorted.slice(0, limit);
}

/**
 * Gets stories from users that the current user follows
 *
 * @param userId - Current user ID
 * @param options - Feed options
 * @returns Array of stories from followed users
 */
export async function getFollowingFeed(
  userId: string,
  options: FeedOptions = {}
): Promise<FeedStory[]> {
  // Get followed user IDs
  const followingIds = await fetchFollowingIds(userId);

  if (followingIds.length === 0) {
    return [];
  }

  // Fetch and map stories
  const stories = await fetchStoriesByUserIds(followingIds, options);
  return mapToFeedStories(stories);
}

/**
 * Gets public stories for a specific user's profile
 *
 * @param userId - User ID
 * @param options - Feed options
 * @returns Array of user's public stories
 */
export async function getUserPublicStories(
  userId: string,
  options: FeedOptions = {}
): Promise<FeedStory[]> {
  const stories = await fetchUserPublicStories(userId, options);
  return mapToFeedStories(stories);
}

/**
 * Gets personalized "For You" feed
 *
 * Algorithm distribution:
 * - 40% from followed users
 * - 30% trending content
 * - 20% based on liked styles
 * - 10% discovery (new stories from non-followed users)
 *
 * @param userId - Current user ID
 * @param options - Feed options
 * @returns Array of personalized stories
 */
export async function getForYouFeed(
  userId: string,
  options: FeedOptions = {}
): Promise<FeedStory[]> {
  const { limit, offset } = normalizeFeedOptions(options);
  const feedStories: FeedStory[] = [];
  const dedup = createDeduplicator<string>();

  // Calculate target counts for each segment
  const followingCount = Math.floor(limit * FOR_YOU_WEIGHTS.following);
  const trendingCount = Math.floor(limit * FOR_YOU_WEIGHTS.trending);
  const styleCount = Math.floor(limit * FOR_YOU_WEIGHTS.styleBased);
  const discoveryCount = Math.floor(limit * FOR_YOU_WEIGHTS.discovery);

  // 1. Following segment (40%)
  if (followingCount > 0) {
    try {
      const followingStories = await getFollowingFeed(userId, {
        limit: followingCount,
        offset: 0,
      });
      addToFeedWithDedup(feedStories, followingStories, dedup, limit);
    } catch (error) {
      console.error('[ForYouFeed] Error fetching following segment:', error);
    }
  }

  // 2. Trending segment (30%)
  if (trendingCount > 0 && feedStories.length < limit) {
    try {
      const trendingStories = await getTrendingStories({
        limit: trendingCount * 2, // Extra for deduplication
        offset: 0,
      });
      addToFeedWithDedup(feedStories, trendingStories, dedup, limit);
    } catch (error) {
      console.error('[ForYouFeed] Error fetching trending segment:', error);
    }
  }

  // 3. Style-based segment (20%)
  if (styleCount > 0 && feedStories.length < limit) {
    try {
      const styleIds = await fetchUserLikedStyleIds(userId);

      if (styleIds.length > 0) {
        const styleStories = await fetchStoriesByStyleIds(
          styleIds,
          userId,
          { limit: styleCount }
        );
        const mappedStyleStories = mapToFeedStories(styleStories);
        addToFeedWithDedup(feedStories, mappedStyleStories, dedup, limit);
      }
    } catch (error) {
      console.error('[ForYouFeed] Error fetching style-based segment:', error);
    }
  }

  // 4. Discovery segment (10%)
  if (discoveryCount > 0 && feedStories.length < limit) {
    try {
      const exclusionIds = await getDiscoveryExclusionIds(userId);
      const discoveryStories = await fetchDiscoveryStories(exclusionIds, {
        limit: discoveryCount,
      });
      const mappedDiscoveryStories = discoveryStories
        .filter((story) => !exclusionIds.includes(story.user_id))
        .map(mapToFeedStory);
      addToFeedWithDedup(feedStories, mappedDiscoveryStories, dedup, limit);
    } catch (error) {
      console.error('[ForYouFeed] Error fetching discovery segment:', error);
    }
  }

  // 5. Fill remaining slots if needed
  if (feedStories.length < limit) {
    try {
      const remaining = limit - feedStories.length;
      const fillStories = await fetchFillStories({ limit: remaining });
      const mappedFillStories = mapToFeedStories(fillStories);
      addToFeedWithDedup(feedStories, mappedFillStories, dedup, limit);
    } catch (error) {
      console.error('[ForYouFeed] Error fetching fill stories:', error);
    }
  }

  // Apply final pagination
  return feedStories.slice(0, limit);
}

// =============================================================================
// Backward Compatibility Alias
// =============================================================================

/**
 * @deprecated Use getForYouFeed instead
 */
export const getFeedStories = getForYouFeed;
