/**
 * Social Module Types
 *
 * Centralized type definitions for all social-related operations.
 * Follows interface segregation principle with focused, composable types.
 */

import type { Database } from '../../../../types';

// =============================================================================
// Database Types
// =============================================================================

export type StoryLikeRow = Database['public']['Tables']['story_likes']['Row'];
export type StoryCommentRow = Database['public']['Tables']['story_comments']['Row'];
export type UserFollowRow = Database['public']['Tables']['user_follows']['Row'];
export type StoryBookmarkRow = Database['public']['Tables']['story_bookmarks']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];

// =============================================================================
// Domain Types
// =============================================================================

/**
 * Comment with user profile information
 */
export interface CommentWithUser extends StoryCommentRow {
  user: ProfileRow;
}

/**
 * Comment with user and nested replies
 */
export interface CommentWithReplies extends CommentWithUser {
  replies?: CommentWithUser[];
}

/**
 * Profile with follow timestamp
 */
export interface ProfileWithFollowTimestamp extends ProfileRow {
  followed_at: string;
}

/**
 * Profile with like timestamp
 */
export interface ProfileWithLikeTimestamp extends ProfileRow {
  liked_at: string;
}

/**
 * Bookmark with story information
 */
export interface BookmarkWithStory extends StoryBookmarkRow {
  story: any; // Story type from database
}

// =============================================================================
// Query Options
// =============================================================================

/**
 * Pagination options for social queries
 */
export interface SocialPaginationOptions {
  limit?: number;
  offset?: number;
}

/**
 * Normalized pagination options with defaults applied
 */
export interface NormalizedPaginationOptions {
  limit: number;
  offset: number;
}

// =============================================================================
// Query Select Strings (for DRY queries)
// =============================================================================

/**
 * Standard profile select for comments
 * Used across all comment queries to ensure consistency
 */
export const COMMENT_PROFILE_SELECT = `
  id,
  email,
  full_name,
  username,
  avatar_url,
  bio,
  follower_count,
  following_count,
  story_count,
  created_at,
  updated_at
` as const;

/**
 * Standard profile select for follow queries
 */
export const FOLLOW_PROFILE_SELECT = `
  id,
  email,
  full_name,
  username,
  avatar_url,
  bio,
  follower_count,
  following_count,
  story_count,
  created_at,
  updated_at
` as const;

/**
 * Standard comment select with profile join
 */
export const COMMENT_WITH_PROFILE_SELECT = `
  *,
  profiles!story_comments_user_id_fkey (
    ${COMMENT_PROFILE_SELECT}
  )
` as const;

/**
 * Standard follow select with follower profile
 */
export const FOLLOW_WITH_FOLLOWER_SELECT = `
  created_at,
  profiles!user_follows_follower_id_fkey (
    ${FOLLOW_PROFILE_SELECT}
  )
` as const;

/**
 * Standard follow select with following profile
 */
export const FOLLOW_WITH_FOLLOWING_SELECT = `
  created_at,
  profiles!user_follows_following_id_fkey (
    ${FOLLOW_PROFILE_SELECT}
  )
` as const;

/**
 * Standard bookmark select with story and profile
 */
export const BOOKMARK_WITH_STORY_SELECT = `
  *,
  stories!story_bookmarks_story_id_fkey (
    *,
    profiles!stories_user_id_fkey (
      id,
      email,
      full_name,
      username,
      avatar_url,
      bio,
      follower_count,
      following_count,
      story_count,
      created_at,
      updated_at
    )
  )
` as const;
