/**
 * Feed Module Constants
 *
 * Centralized configuration for feed algorithms and defaults.
 * Provides type-safe constants for consistent feed behavior.
 */

import type { FeedAlgorithmWeights } from '../types';

// =============================================================================
// Pagination Defaults
// =============================================================================

/**
 * Default pagination settings
 */
export const FEED_DEFAULTS = {
  /** Default number of items per page */
  LIMIT: 20,
  /** Default offset for pagination */
  OFFSET: 0,
  /** Multiplier for fetching extra items (for deduplication/filtering) */
  FETCH_MULTIPLIER: 2,
  /** Extra items to fetch for style-based recommendations */
  STYLE_FETCH_MULTIPLIER: 3,
} as const;

// =============================================================================
// Algorithm Weights
// =============================================================================

/**
 * Default "For You" feed algorithm weights
 * Total should equal 1.0 (100%)
 */
export const FOR_YOU_WEIGHTS: FeedAlgorithmWeights = {
  /** Stories from users the viewer follows */
  following: 0.4,
  /** Trending content based on engagement */
  trending: 0.3,
  /** Content matching user's liked styles */
  styleBased: 0.2,
  /** New content from non-followed users */
  discovery: 0.1,
} as const;

/**
 * Mixed feed distribution (stories vs images)
 */
export const MIXED_FEED_WEIGHTS = {
  /** Percentage of stories in mixed feed */
  STORIES: 0.5,
  /** Percentage of images in mixed feed */
  IMAGES: 0.5,
} as const;

// =============================================================================
// Trending Score Configuration
// =============================================================================

/**
 * Trending score calculation parameters
 */
export const TRENDING_SCORE_CONFIG = {
  /** Points per view */
  VIEW_WEIGHT: 1,
  /** Points per like */
  LIKE_WEIGHT: 5,
  /** Base recency bonus points */
  RECENCY_BONUS_BASE: 100,
  /** Hours over which recency bonus decays to zero */
  RECENCY_DECAY_HOURS: 24,
  /** Minimum age in hours (prevents division issues) */
  MIN_AGE_HOURS: 1,
} as const;

// =============================================================================
// RPC Function Names
// =============================================================================

/**
 * Database RPC function names for optimized queries
 */
export const RPC_FUNCTIONS = {
  /** Mixed feed with both stories and images */
  MIXED_FEED: 'get_mixed_feed',
  /** Trending images from materialized view */
  TRENDING_IMAGES: 'get_trending_images',
  /** Images from followed users */
  FOLLOWING_IMAGES: 'get_following_images',
} as const;

// =============================================================================
// Error Codes
// =============================================================================

/**
 * PostgreSQL/Supabase error codes for fallback handling
 */
export const DB_ERROR_CODES = {
  /** Function not found error */
  FUNCTION_NOT_FOUND: 'PGRST202',
  /** Record not found error */
  NOT_FOUND: 'PGRST116',
} as const;

// =============================================================================
// Cache Configuration
// =============================================================================

/**
 * Cache settings for feed data (future use)
 */
export const CACHE_CONFIG = {
  /** TTL for trending feed in seconds */
  TRENDING_TTL: 300, // 5 minutes
  /** TTL for following feed in seconds */
  FOLLOWING_TTL: 60, // 1 minute
  /** TTL for for-you feed in seconds */
  FOR_YOU_TTL: 120, // 2 minutes
} as const;
