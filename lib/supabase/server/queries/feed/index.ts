/**
 * Feed Module
 *
 * Comprehensive feed system for personalized content discovery.
 *
 * Architecture Overview:
 * ┌─────────────────────────────────────────────────────────────┐
 * │                      Public API (index.ts)                   │
 * ├─────────────────────────────────────────────────────────────┤
 * │                   Services Layer                             │
 * │  ┌──────────────┐ ┌──────────────┐ ┌──────────────────────┐ │
 * │  │ StoryFeed    │ │ ImageFeed    │ │ MixedFeed            │ │
 * │  │ Service      │ │ Service      │ │ Service              │ │
 * │  └──────────────┘ └──────────────┘ └──────────────────────┘ │
 * ├─────────────────────────────────────────────────────────────┤
 * │                   Repository Layer                           │
 * │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────────┐  │
 * │  │ Story    │ │ Image    │ │ Follow   │ │ Profile        │  │
 * │  │ Repo     │ │ Repo     │ │ Repo     │ │ Repo           │  │
 * │  └──────────┘ └──────────┘ └──────────┘ └────────────────┘  │
 * ├─────────────────────────────────────────────────────────────┤
 * │              Support Modules                                 │
 * │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────────┐  │
 * │  │ Types    │ │ Mappers  │ │ Utils    │ │ Constants      │  │
 * │  └──────────┘ └──────────┘ └──────────┘ └────────────────┘  │
 * └─────────────────────────────────────────────────────────────┘
 *
 * Feed Types:
 * - Trending: Content ranked by engagement (views, likes) with recency decay
 * - Following: Content from users the current user follows
 * - For You: Personalized mix (40% following, 30% trending, 20% style-based, 10% discovery)
 * - Mixed: Combination of stories and images for diverse feeds
 *
 * Key Features:
 * - Optimized RPC functions with automatic fallback
 * - Efficient deduplication across feed segments
 * - Trending score calculation with configurable weights
 * - Clean separation of concerns (Repository → Service → API)
 * - Full TypeScript type safety
 *
 * @module feed
 */

// =============================================================================
// Type Exports
// =============================================================================

export type {
  // Core types
  FeedStory,
  FeedImagePost,
  FeedOptions,
  CreatorInfo,
  MixedFeedItem,
  // Algorithm configuration
  FeedAlgorithmWeights,
  // Database types
  ProfileRow,
  // Raw data types (for advanced use)
  RawStoryWithProfile,
  RawImageWithProfile,
  RpcImageResult,
  RpcMixedFeedItem,
} from './types';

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
} from './constants';

// =============================================================================
// Service Exports (Primary Public API)
// =============================================================================

// Story Feeds
export {
  getTrendingStories,
  getFollowingFeed,
  getUserPublicStories,
  getForYouFeed,
  getFeedStories, // Deprecated alias for getForYouFeed
} from './services/storyFeedService';

// Image Feeds
export {
  getTrendingImagePosts,
  getFollowingImagePosts,
  getUserImagePosts,
} from './services/imageFeedService';

// Mixed Feeds
export { getFeedWithImages } from './services/mixedFeedService';

// Profile Operations
export { getPublicProfile } from './services/profileFeedService';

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
} from './utils';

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
} from './mappers';

// =============================================================================
// Repository Exports (for direct data access)
// =============================================================================

export * from './repositories';
