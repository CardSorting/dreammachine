/**
 * Social Module Constants
 *
 * Centralized configuration for social operations including
 * RPC function names, pagination defaults, and error codes.
 */

// =============================================================================
// Pagination Defaults
// =============================================================================

/**
 * Default pagination settings for social queries
 */
export const SOCIAL_DEFAULTS = {
  /** Default number of items per page */
  LIMIT: 50,
  /** Default offset for pagination */
  OFFSET: 0,
} as const;

// =============================================================================
// RPC Function Names
// =============================================================================

/**
 * Database RPC function names for social operations
 * Centralized to ensure consistency and easy refactoring
 */
export const SOCIAL_RPC_FUNCTIONS = {
  // Story likes
  INCREMENT_STORY_LIKES: 'increment_story_likes',
  DECREMENT_STORY_LIKES: 'decrement_story_likes',
  
  // Story comments
  INCREMENT_STORY_COMMENTS: 'increment_story_comments',
  DECREMENT_STORY_COMMENTS: 'decrement_story_comments',
  
  // User follows
  INCREMENT_USER_FOLLOWERS: 'increment_user_followers',
  DECREMENT_USER_FOLLOWERS: 'decrement_user_followers',
  INCREMENT_USER_FOLLOWING: 'increment_user_following',
  DECREMENT_USER_FOLLOWING: 'decrement_user_following',
  
  // Story bookmarks
  INCREMENT_STORY_BOOKMARKS: 'increment_story_bookmarks',
  DECREMENT_STORY_BOOKMARKS: 'decrement_story_bookmarks',
} as const;

// =============================================================================
// Error Codes
// =============================================================================

/**
 * PostgreSQL/Supabase error codes for social operations
 */
export const SOCIAL_ERROR_CODES = {
  /** Record not found error */
  NOT_FOUND: 'PGRST116',
  /** Table not found error */
  TABLE_NOT_FOUND: 'PGRST205',
} as const;
