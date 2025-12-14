/**
 * Story Repository
 *
 * Data access layer for story-related feed queries.
 * Follows Repository pattern for clean separation of data access concerns.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import { FEED_DEFAULTS } from '../constants';
import { STORY_WITH_PROFILE_SELECT } from '../types';
import type { FeedOptions, RawStoryWithProfile } from '../types';
import { normalizeFeedOptions, calculateQueryRange } from '../utils';

// =============================================================================
// Types
// =============================================================================

interface StoryQueryParams {
  isPublic?: boolean;
  userIds?: string[];
  styleIds?: string[];
  excludeUserIds?: string[];
  limit: number;
  offset: number;
  orderBy?: 'created_at' | 'view_count' | 'like_count';
  orderDirection?: 'asc' | 'desc';
  fetchMultiplier?: number;
}

// =============================================================================
// Repository Functions
// =============================================================================

/**
 * Fetches public stories with profile data
 *
 * @param options - Query options
 * @returns Array of stories with profiles
 */
export async function fetchPublicStories(
  options: FeedOptions = {}
): Promise<RawStoryWithProfile[]> {
  const supabase = await createClient();
  const { limit, offset } = normalizeFeedOptions(options);
  const [start, end] = calculateQueryRange(offset, limit, FEED_DEFAULTS.FETCH_MULTIPLIER);

  const { data, error } = await supabase
    .from('stories')
    .select(STORY_WITH_PROFILE_SELECT)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .range(start, end);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data ?? []) as RawStoryWithProfile[];
}

/**
 * Fetches stories from specific users
 *
 * @param userIds - Array of user IDs to fetch stories from
 * @param options - Query options
 * @returns Array of stories with profiles
 */
export async function fetchStoriesByUserIds(
  userIds: string[],
  options: FeedOptions = {}
): Promise<RawStoryWithProfile[]> {
  if (userIds.length === 0) {
    return [];
  }

  const supabase = await createClient();
  const { limit, offset } = normalizeFeedOptions(options);
  const [start, end] = calculateQueryRange(offset, limit);

  const { data, error } = await supabase
    .from('stories')
    .select(STORY_WITH_PROFILE_SELECT)
    .in('user_id', userIds)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .range(start, end);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data ?? []) as RawStoryWithProfile[];
}

/**
 * Fetches public stories for a specific user
 *
 * @param userId - User ID
 * @param options - Query options
 * @returns Array of user's public stories
 */
export async function fetchUserPublicStories(
  userId: string,
  options: FeedOptions = {}
): Promise<RawStoryWithProfile[]> {
  const supabase = await createClient();
  const { limit, offset } = normalizeFeedOptions(options);
  const [start, end] = calculateQueryRange(offset, limit);

  const { data, error } = await supabase
    .from('stories')
    .select(STORY_WITH_PROFILE_SELECT)
    .eq('user_id', userId)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .range(start, end);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data ?? []) as RawStoryWithProfile[];
}

/**
 * Fetches stories by style IDs
 *
 * @param styleIds - Array of style IDs
 * @param excludeUserId - User ID to exclude (usually current user)
 * @param options - Query options with multiplier for filtering
 * @returns Array of stories with profiles
 */
export async function fetchStoriesByStyleIds(
  styleIds: string[],
  excludeUserId: string,
  options: FeedOptions = {}
): Promise<RawStoryWithProfile[]> {
  if (styleIds.length === 0) {
    return [];
  }

  const supabase = await createClient();
  const { limit, offset } = normalizeFeedOptions(options);
  // Fetch extra for filtering after deduplication
  const fetchLimit = limit * FEED_DEFAULTS.STYLE_FETCH_MULTIPLIER;

  const { data, error } = await supabase
    .from('stories')
    .select(STORY_WITH_PROFILE_SELECT)
    .in('style_id', styleIds)
    .eq('is_public', true)
    .neq('user_id', excludeUserId)
    .order('created_at', { ascending: false })
    .limit(fetchLimit);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data ?? []) as RawStoryWithProfile[];
}

/**
 * Fetches stories excluding specific users (for discovery)
 *
 * @param excludeUserIds - User IDs to exclude
 * @param options - Query options
 * @returns Array of stories with profiles
 */
export async function fetchDiscoveryStories(
  excludeUserIds: string[],
  options: FeedOptions = {}
): Promise<RawStoryWithProfile[]> {
  const supabase = await createClient();
  const { limit } = normalizeFeedOptions(options);
  // Fetch extra for filtering
  const fetchLimit = limit * FEED_DEFAULTS.STYLE_FETCH_MULTIPLIER;

  const { data, error } = await supabase
    .from('stories')
    .select(STORY_WITH_PROFILE_SELECT)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .limit(fetchLimit);

  if (error) {
    throw handleDatabaseError(error);
  }

  // Filter out excluded users in application layer
  const filtered = (data ?? []).filter(
    (story: any) => !excludeUserIds.includes(story.user_id)
  );

  return filtered as RawStoryWithProfile[];
}

/**
 * Fetches liked stories for a user (to determine style preferences)
 *
 * Note: story_likes table was removed in migration 009. This function
 * returns an empty array to gracefully handle the missing table.
 *
 * @param userId - User ID
 * @param limit - Maximum number of liked stories to fetch
 * @returns Array of style IDs from liked stories (empty if table doesn't exist)
 */
export async function fetchUserLikedStyleIds(
  userId: string,
  limit: number = 50
): Promise<string[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_likes')
    .select(`
      stories!inner (
        id,
        style_id
      )
    `)
    .eq('user_id', userId)
    .limit(limit);

  // Handle missing table gracefully (PGRST205 = table not found)
  if (error) {
    if (error.code === 'PGRST205' || error.message?.includes('story_likes')) {
      // Table doesn't exist, return empty array
      return [];
    }
    throw handleDatabaseError(error);
  }

  // Extract unique style IDs
  const styleIds = new Set<string>();
  (data ?? []).forEach((like: any) => {
    if (like.stories?.style_id) {
      styleIds.add(like.stories.style_id);
    }
  });

  return Array.from(styleIds);
}

/**
 * Fetches fill stories (any public stories for padding)
 *
 * @param options - Query options
 * @returns Array of stories with profiles
 */
export async function fetchFillStories(
  options: FeedOptions = {}
): Promise<RawStoryWithProfile[]> {
  const supabase = await createClient();
  const { limit } = normalizeFeedOptions(options);
  // Fetch double for deduplication buffer
  const fetchLimit = limit * 2;

  const { data, error } = await supabase
    .from('stories')
    .select(STORY_WITH_PROFILE_SELECT)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .limit(fetchLimit);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (data ?? []) as RawStoryWithProfile[];
}
