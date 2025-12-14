/**
 * Social Module
 *
 * Comprehensive social interaction system for stories and users.
 *
 * Architecture Overview:
 * ┌─────────────────────────────────────────────────────────────┐
 * │                      Public API (index.ts)                   │
 * ├─────────────────────────────────────────────────────────────┤
 * │                   Services Layer                             │
 * │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐  │
 * │  │ Like    │ │ Comment  │ │ Follow   │ │ Bookmark     │  │
 * │  │ Service │ │ Service  │ │ Service  │ │ Service      │  │
 * │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘  │
 * ├─────────────────────────────────────────────────────────────┤
 * │                   Repository Layer                           │
 * │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐  │
 * │  │ Like    │ │ Comment  │ │ Follow   │ │ Bookmark     │  │
 * │  │ Repo    │ │ Repo     │ │ Repo     │ │ Repo         │  │
 * │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘  │
 * ├─────────────────────────────────────────────────────────────┤
 * │              Support Modules                                 │
 * │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────────┐  │
 * │  │ Types    │ │ Utils    │ │ Constants│ │                │  │
 * │  └──────────┘ └──────────┘ └──────────┘ └────────────────┘  │
 * └─────────────────────────────────────────────────────────────┘
 *
 * Features:
 * - Story likes (with count-based toggle due to table removal)
 * - Story comments (with nested replies)
 * - User follows (with follower/following counts)
 * - Story bookmarks (with count tracking)
 *
 * Key Features:
 * - Clean separation of concerns (Repository → Service → API)
 * - DRY principles with shared utilities and constants
 * - Atomic observability with focused modules
 * - Full TypeScript type safety
 * - Consistent error handling
 * - Optimized RPC functions for count updates
 *
 * @module social
 */

// =============================================================================
// Type Exports
// =============================================================================

export type {
  // Database types
  StoryLikeRow,
  StoryCommentRow,
  UserFollowRow,
  StoryBookmarkRow,
  ProfileRow,
  // Domain types
  CommentWithUser,
  CommentWithReplies,
  ProfileWithFollowTimestamp,
  ProfileWithLikeTimestamp,
  BookmarkWithStory,
  // Query options
  SocialPaginationOptions,
  NormalizedPaginationOptions,
} from './types';

// =============================================================================
// Constants Exports (for configuration/testing)
// =============================================================================

export {
  SOCIAL_DEFAULTS,
  SOCIAL_RPC_FUNCTIONS,
  SOCIAL_ERROR_CODES,
} from './constants';

// =============================================================================
// Service Exports (Primary Public API)
// =============================================================================

// Story Likes
export {
  toggleStoryLike,
  hasUserLikedStory,
  getStoryLikes,
} from './services/likeService';

// Story Comments
export {
  addStoryComment,
  getStoryComments,
  updateStoryComment,
  deleteStoryComment,
} from './services/commentService';

// User Follows
export {
  toggleFollow,
  isFollowing,
  getUserFollowers,
  getUserFollowing,
} from './services/followService';

// Story Bookmarks
export {
  toggleStoryBookmark,
  hasUserBookmarkedStory,
  getUserBookmarks,
} from './services/bookmarkService';

// =============================================================================
// Utility Exports (for advanced use cases)
// =============================================================================

export {
  normalizePaginationOptions,
  calculateQueryRange,
  incrementStoryLikes,
  decrementStoryLikes,
  incrementStoryComments,
  decrementStoryComments,
  incrementUserFollowers,
  decrementUserFollowers,
  incrementUserFollowing,
  decrementUserFollowing,
  incrementStoryBookmarks,
  decrementStoryBookmarks,
  checkRelationshipExists,
} from './utils';

// =============================================================================
// Repository Exports (for direct data access)
// =============================================================================

export * from './repositories';

// =============================================================================
// Core Module Exports (for advanced use cases)
// =============================================================================

export {
  // Interfaces
  type ILogger,
  type IMetricsCollector,
  type ObservabilityContext,
  type OperationMetrics,
  type IToggleRepository,
  type IToggleService,
  type ICountRepository,
  type ICountService,
  type IRPCService,
  type RPCOperationConfig,
  type ToggleResult,
  // Observability
  createObservabilityContext,
  withObservability,
  generateOperationId,
  defaultLogger,
  defaultMetrics,
  // Services
  createRPCService,
  RPCService,
  createToggleService,
  ToggleService,
  // Query Builders
  buildPaginatedQuery,
  transformProfileJoin,
  transformNestedData,
  type QueryOptions,
} from './core';
