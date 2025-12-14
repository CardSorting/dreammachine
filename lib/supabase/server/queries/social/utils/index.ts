/**
 * Social Module Utilities
 *
 * Shared utility functions for social operations including
 * RPC calls, pagination normalization, and data transformation.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import { SOCIAL_RPC_FUNCTIONS, SOCIAL_DEFAULTS } from '../constants';
import type { NormalizedPaginationOptions, SocialPaginationOptions } from '../types';

// =============================================================================
// Pagination Helpers
// =============================================================================

/**
 * Normalizes pagination options with defaults
 *
 * @param options - Partial pagination options
 * @returns Complete pagination options with defaults applied
 */
export function normalizePaginationOptions(
  options: SocialPaginationOptions = {}
): NormalizedPaginationOptions {
  return {
    limit: options.limit ?? SOCIAL_DEFAULTS.LIMIT,
    offset: options.offset ?? SOCIAL_DEFAULTS.OFFSET,
  };
}

/**
 * Calculates range for Supabase queries
 *
 * @param offset - Starting offset
 * @param limit - Number of items
 * @returns Tuple of [start, end] for range query
 */
export function calculateQueryRange(offset: number, limit: number): [number, number] {
  return [offset, offset + limit - 1];
}

// =============================================================================
// RPC Function Helpers
// =============================================================================

/**
 * Increments story like count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function incrementStoryLikes(storyId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(SOCIAL_RPC_FUNCTIONS.INCREMENT_STORY_LIKES, {
    story_id_param: storyId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Decrements story like count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function decrementStoryLikes(storyId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(SOCIAL_RPC_FUNCTIONS.DECREMENT_STORY_LIKES, {
    story_id_param: storyId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Increments story comment count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function incrementStoryComments(storyId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(SOCIAL_RPC_FUNCTIONS.INCREMENT_STORY_COMMENTS, {
    story_id_param: storyId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Decrements story comment count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function decrementStoryComments(storyId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(SOCIAL_RPC_FUNCTIONS.DECREMENT_STORY_COMMENTS, {
    story_id_param: storyId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Increments user follower count via RPC
 *
 * @param userId - User ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function incrementUserFollowers(userId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(SOCIAL_RPC_FUNCTIONS.INCREMENT_USER_FOLLOWERS, {
    user_id_param: userId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Decrements user follower count via RPC
 *
 * @param userId - User ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function decrementUserFollowers(userId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(SOCIAL_RPC_FUNCTIONS.DECREMENT_USER_FOLLOWERS, {
    user_id_param: userId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Increments user following count via RPC
 *
 * @param userId - User ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function incrementUserFollowing(userId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(SOCIAL_RPC_FUNCTIONS.INCREMENT_USER_FOLLOWING, {
    user_id_param: userId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Decrements user following count via RPC
 *
 * @param userId - User ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function decrementUserFollowing(userId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(SOCIAL_RPC_FUNCTIONS.DECREMENT_USER_FOLLOWING, {
    user_id_param: userId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Increments story bookmark count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function incrementStoryBookmarks(storyId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(SOCIAL_RPC_FUNCTIONS.INCREMENT_STORY_BOOKMARKS, {
    story_id_param: storyId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Decrements story bookmark count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function decrementStoryBookmarks(storyId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(SOCIAL_RPC_FUNCTIONS.DECREMENT_STORY_BOOKMARKS, {
    story_id_param: storyId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

// =============================================================================
// Toggle Operation Helpers
// =============================================================================

/**
 * Generic toggle operation result
 */
export interface ToggleResult {
  exists: boolean;
  id: string | null;
}

/**
 * Checks if a relationship exists and returns its ID
 *
 * @param table - Table name (must be a valid table from the database schema)
 * @param conditions - Query conditions
 * @returns Toggle result with existence status and ID
 */
export async function checkRelationshipExists(
  table: 'user_follows' | 'story_bookmarks',
  conditions: Record<string, any>
): Promise<ToggleResult> {
  const supabase = await createClient();
  let query = supabase.from(table).select('id');

  // Apply conditions
  for (const [key, value] of Object.entries(conditions)) {
    query = query.eq(key, value);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    throw handleDatabaseError(error);
  }

  return {
    exists: !!data,
    id: data?.id ?? null,
  };
}
