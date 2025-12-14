/**
 * Feed Module Types
 *
 * Centralized type definitions for all feed-related operations.
 * Follows interface segregation principle with focused, composable types.
 */

import type { Database } from '../../../../types';

// =============================================================================
// Database Types
// =============================================================================

export type StoryRow = Database['public']['Tables']['stories']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];

// =============================================================================
// Creator Information
// =============================================================================

/**
 * Creator information attached to feed items
 */
export interface CreatorInfo {
  creator_id: string;
  creator_name: string | null;
  creator_avatar: string | null;
  creator_username: string | null;
}

// =============================================================================
// Feed Story Types
// =============================================================================

/**
 * Story with creator information for feed display
 */
export interface FeedStory extends StoryRow, CreatorInfo {
  trending_score?: number;
  createdAt?: string;
}

/**
 * Raw story data from database with joined profile
 */
export interface RawStoryWithProfile extends StoryRow {
  profiles: {
    id: string;
    full_name: string | null;
    username: string | null;
    avatar_url: string | null;
  } | null;
}

// =============================================================================
// Feed Image Types
// =============================================================================

/**
 * Image post for feed display
 */
export interface FeedImagePost extends CreatorInfo {
  id: string;
  storyId: string;
  userId: string;
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string | null;
  finalPrompt: string;
  imageUrl: string;
  format: 'square' | 'portrait';
  model: string;
  generationTimeMs: number | null;
  createdAt: string;
  storyTitle?: string;
  trending_score?: number;
}

/**
 * Raw image data from database queries
 */
export interface RawImageWithProfile {
  id: string;
  story_id: string;
  user_id: string;
  page_index: number;
  image_prompt: string;
  style_modifier: string | null;
  image_url: string;
  format: string;
  created_at: string;
  stories?: { id: string; title: string } | null;
  profiles?: {
    id: string;
    full_name: string | null;
    username: string | null;
    avatar_url: string | null;
  } | null;
}

/**
 * Image data from RPC function
 */
export interface RpcImageResult {
  id: string;
  story_id: string;
  user_id: string;
  page_index: number;
  image_prompt: string;
  style_modifier: string | null;
  image_url: string;
  format: string;
  created_at: string;
  story_title?: string;
  creator_name?: string;
  creator_avatar?: string;
  creator_username?: string;
  trending_score?: number;
}

// =============================================================================
// Mixed Feed Types
// =============================================================================

/**
 * Result from mixed feed RPC function
 */
export interface RpcMixedFeedItem {
  item_id: string;
  item_type: 'story' | 'image';
  user_id: string;
  title: string;
  image_url: string | null;
  video_url: string | null;
  created_at: string;
  view_count: number;
  like_count: number;
  creator_name: string | null;
  creator_avatar: string | null;
  creator_username: string | null;
  trending_score: number;
}

/**
 * Mixed feed item with type discriminator
 */
export type MixedFeedItem =
  | (FeedStory & { type?: 'story' })
  | (FeedImagePost & { type: 'image' });

// =============================================================================
// Query Options
// =============================================================================

/**
 * Pagination options for feed queries
 */
export interface FeedOptions {
  limit?: number;
  offset?: number;
}

/**
 * Algorithm distribution configuration
 */
export interface FeedAlgorithmWeights {
  following: number;
  trending: number;
  styleBased: number;
  discovery: number;
}

// =============================================================================
// Query Select Strings (for DRY queries)
// =============================================================================

/**
 * Standard profile join select for stories
 */
export const STORY_WITH_PROFILE_SELECT = `
  *,
  profiles!stories_user_id_fkey (
    id,
    full_name,
    username,
    avatar_url
  )
` as const;

/**
 * Standard image generation select with joins
 */
export const IMAGE_WITH_PROFILE_SELECT = `
  id,
  story_id,
  user_id,
  page_index,
  image_prompt,
  style_modifier,
  image_url,
  format,
  created_at,
  stories (id, title),
  profiles!image_generations_user_id_fkey (id, full_name, username, avatar_url)
` as const;
