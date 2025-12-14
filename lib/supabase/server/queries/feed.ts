/**
 * Feed Algorithm Queries
 *
 * This module provides feed algorithms for personalized content discovery:
 * - Trending stories (based on engagement score)
 * - Following feed (stories from followed users)
 * - For You feed (personalized algorithm)
 * - Mixed feed (stories + images)
 *
 * @module feed
 *
 * Architecture: This file re-exports from the modular feed system.
 * See ./feed/index.ts for the full module structure.
 *
 * The feed module follows clean architecture principles:
 * - Types: Centralized type definitions
 * - Constants: Configuration and defaults
 * - Mappers: Data transformation functions
 * - Utils: Utility functions (scoring, deduplication)
 * - Repositories: Data access layer
 * - Services: Business logic layer
 */

// =============================================================================
// Type Exports
// =============================================================================

export type {
  FeedStory,
  FeedImagePost,
  FeedOptions,
  CreatorInfo,
  MixedFeedItem,
  FeedAlgorithmWeights,
  ProfileRow,
  RawStoryWithProfile,
  RawImageWithProfile,
  RpcImageResult,
  RpcMixedFeedItem,
} from './feed/types';

// =============================================================================
// Constants Exports (for configuration/testing)
// =============================================================================

export {
  FEED_DEFAULTS,
  FOR_YOU_WEIGHTS,
  MIXED_FEED_WEIGHTS,
  TRENDING_SCORE_CONFIG,
  RPC_FUNCTIONS,
  DB_ERROR_CODES,
  CACHE_CONFIG,
} from './feed/constants';

// =============================================================================
// Service Exports (Primary Public API)
// =============================================================================

// Story Feeds
export {
  getTrendingStories,
  getFollowingFeed,
  getUserPublicStories,
  getForYouFeed,
  getFeedStories,
} from './feed/services/storyFeedService';

// Image Feeds
export {
  getTrendingImagePosts,
  getFollowingImagePosts,
  getUserImagePosts,
} from './feed/services/imageFeedService';

// Mixed Feeds
export { getFeedWithImages } from './feed/services/mixedFeedService';

// Profile Operations
export { getPublicProfile } from './feed/services/profileFeedService';

// =============================================================================
// Utility Exports (for advanced use cases)
// =============================================================================

export {
  calculateTrendingScore,
  normalizeFeedOptions,
  createDeduplicator,
  sortByTrendingScore,
  sortByCreationDate,
  isRpcNotFoundError,
} from './feed/utils';

// =============================================================================
// Mapper Exports (for custom transformations)
// =============================================================================

export {
  mapCreatorInfo,
  mapToFeedStory,
  mapToFeedStories,
  mapToFeedStoryWithScore,
  mapToFeedImagePost,
  mapToFeedImagePosts,
  mapRpcToFeedImagePost,
  mapRpcToFeedImagePosts,
  mapMixedFeedItem,
  mapMixedFeedItems,
} from './feed/mappers';

// =============================================================================
// Repository Exports (for direct data access)
// =============================================================================

// Story Repository
export {
  fetchPublicStories,
  fetchStoriesByUserIds,
  fetchUserPublicStories,
  fetchStoriesByStyleIds,
  fetchDiscoveryStories,
  fetchFillStories,
  fetchUserLikedStyleIds,
} from './feed/repositories/storyRepository';

// Image Repository
export {
  fetchTrendingImagesRpc,
  fetchFollowingImagesRpc,
  fetchImagesDirectly,
  fetchImagesByUserIds,
  fetchTrendingImages,
  fetchFollowingImages,
} from './feed/repositories/imageRepository';

// Follow Repository
export {
  fetchFollowingIds,
  fetchFollowerIds,
  isFollowing,
  fetchFollowRelationships,
  getDiscoveryExclusionIds,
} from './feed/repositories/followRepository';

// Profile Repository
export {
  fetchPublicProfile,
  fetchProfilesByIds,
} from './feed/repositories/profileRepository';
