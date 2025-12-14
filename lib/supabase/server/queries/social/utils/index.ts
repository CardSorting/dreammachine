/**
 * Social Module Utilities
 *
 * Shared utility functions for social operations including
 * RPC calls, pagination normalization, and data transformation.
 *
 * Refactored to use core abstractions and eliminate duplication.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import { SOCIAL_RPC_FUNCTIONS, SOCIAL_DEFAULTS } from '../constants';
import type { NormalizedPaginationOptions, SocialPaginationOptions } from '../types';
import type { RPCOperationConfig, ToggleResult } from '../core/interfaces';
import { createRPCService, createObservabilityContext, generateOperationId } from '../core';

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
// RPC Function Helpers (Refactored to use RPCService)
// =============================================================================

/**
 * Generic RPC operation executor
 * Consolidates all increment/decrement operations
 */
async function executeRPCOperation(
  config: RPCOperationConfig,
  resourceId: string,
  operation: 'increment' | 'decrement'
): Promise<void> {
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    undefined,
    resourceId
  );
  const rpcService = createRPCService(context);

  if (operation === 'increment') {
    await rpcService.increment(config, resourceId);
  } else {
    await rpcService.decrement(config, resourceId);
  }
}

/**
 * Increments story like count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function incrementStoryLikes(storyId: string): Promise<void> {
  await executeRPCOperation(
    {
      functionName: SOCIAL_RPC_FUNCTIONS.INCREMENT_STORY_LIKES,
      paramName: 'story_id_param',
      resourceType: 'story',
    },
    storyId,
    'increment'
  );
}

/**
 * Decrements story like count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function decrementStoryLikes(storyId: string): Promise<void> {
  await executeRPCOperation(
    {
      functionName: SOCIAL_RPC_FUNCTIONS.DECREMENT_STORY_LIKES,
      paramName: 'story_id_param',
      resourceType: 'story',
    },
    storyId,
    'decrement'
  );
}

/**
 * Increments story comment count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function incrementStoryComments(storyId: string): Promise<void> {
  await executeRPCOperation(
    {
      functionName: SOCIAL_RPC_FUNCTIONS.INCREMENT_STORY_COMMENTS,
      paramName: 'story_id_param',
      resourceType: 'story',
    },
    storyId,
    'increment'
  );
}

/**
 * Decrements story comment count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function decrementStoryComments(storyId: string): Promise<void> {
  await executeRPCOperation(
    {
      functionName: SOCIAL_RPC_FUNCTIONS.DECREMENT_STORY_COMMENTS,
      paramName: 'story_id_param',
      resourceType: 'story',
    },
    storyId,
    'decrement'
  );
}

/**
 * Increments user follower count via RPC
 *
 * @param userId - User ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function incrementUserFollowers(userId: string): Promise<void> {
  await executeRPCOperation(
    {
      functionName: SOCIAL_RPC_FUNCTIONS.INCREMENT_USER_FOLLOWERS,
      paramName: 'user_id_param',
      resourceType: 'user',
    },
    userId,
    'increment'
  );
}

/**
 * Decrements user follower count via RPC
 *
 * @param userId - User ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function decrementUserFollowers(userId: string): Promise<void> {
  await executeRPCOperation(
    {
      functionName: SOCIAL_RPC_FUNCTIONS.DECREMENT_USER_FOLLOWERS,
      paramName: 'user_id_param',
      resourceType: 'user',
    },
    userId,
    'decrement'
  );
}

/**
 * Increments user following count via RPC
 *
 * @param userId - User ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function incrementUserFollowing(userId: string): Promise<void> {
  await executeRPCOperation(
    {
      functionName: SOCIAL_RPC_FUNCTIONS.INCREMENT_USER_FOLLOWING,
      paramName: 'user_id_param',
      resourceType: 'user',
    },
    userId,
    'increment'
  );
}

/**
 * Decrements user following count via RPC
 *
 * @param userId - User ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function decrementUserFollowing(userId: string): Promise<void> {
  await executeRPCOperation(
    {
      functionName: SOCIAL_RPC_FUNCTIONS.DECREMENT_USER_FOLLOWING,
      paramName: 'user_id_param',
      resourceType: 'user',
    },
    userId,
    'decrement'
  );
}

/**
 * Increments story bookmark count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function incrementStoryBookmarks(storyId: string): Promise<void> {
  await executeRPCOperation(
    {
      functionName: SOCIAL_RPC_FUNCTIONS.INCREMENT_STORY_BOOKMARKS,
      paramName: 'story_id_param',
      resourceType: 'story',
    },
    storyId,
    'increment'
  );
}

/**
 * Decrements story bookmark count via RPC
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If RPC call fails
 */
export async function decrementStoryBookmarks(storyId: string): Promise<void> {
  await executeRPCOperation(
    {
      functionName: SOCIAL_RPC_FUNCTIONS.DECREMENT_STORY_BOOKMARKS,
      paramName: 'story_id_param',
      resourceType: 'story',
    },
    storyId,
    'decrement'
  );
}

// =============================================================================
// Toggle Operation Helpers
// =============================================================================

/**
 * Checks if a relationship exists and returns its ID
 *
 * @param table - Table name (must be a valid table from the database schema)
 * @param conditions - Query conditions
 * @returns Toggle result with existence status and ID
 */
export async function checkRelationshipExists(
  table: 'user_follows' | 'story_bookmarks' | 'story_likes',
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

// Re-export ToggleResult for backward compatibility
export type { ToggleResult };
