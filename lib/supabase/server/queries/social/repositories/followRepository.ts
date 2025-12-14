/**
 * Follow Repository
 *
 * Data access layer for user follow operations.
 * Refactored to use base abstractions and eliminate duplication.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError, DatabaseError } from '../../../../errors';
import {
  incrementUserFollowers,
  decrementUserFollowers,
  incrementUserFollowing,
  decrementUserFollowing,
  checkRelationshipExists,
} from '../utils';
import {
  FOLLOW_WITH_FOLLOWER_SELECT,
  FOLLOW_WITH_FOLLOWING_SELECT,
  type ProfileWithFollowTimestamp,
  type NormalizedPaginationOptions,
} from '../types';
import { buildPaginatedQuery, transformNestedData } from '../core/queryBuilder';
import type { IToggleRepository, ObservabilityContext } from '../core/interfaces';
import { withObservability } from '../core/observability';

// =============================================================================
// Follow Repository Implementation
// =============================================================================

/**
 * Follow Repository Class
 * Implements toggle repository interface
 */
export class FollowRepository implements IToggleRepository<string> {
  constructor(private context: ObservabilityContext) {}

  getContext(): ObservabilityContext {
    return this.context;
  }

  /**
   * Check if follow relationship exists
   */
  async checkExists(conditions: Record<string, unknown>): Promise<{ exists: boolean; id: string | null }> {
    return withObservability(
      this.context,
      'follow.checkExists',
      async () => {
        return checkRelationshipExists('user_follows', conditions);
      }
    );
  }

  /**
   * Create follow relationship
   */
  async create(data: Record<string, unknown>): Promise<string> {
    return withObservability(
      this.context,
      'follow.create',
      async () => {
        const followerId = data.follower_id as string;
        const followingId = data.following_id as string;

        if (followerId === followingId) {
          throw new DatabaseError('Cannot follow yourself');
        }

        const supabase = await createClient();
        // Type assertion needed for Supabase strict typing
        const { data: result, error } = await supabase
          .from('user_follows')
          .insert(data as any)
          .select('id')
          .single();

        if (error) {
          throw handleDatabaseError(error);
        }

        if (!result) {
          throw new Error('Failed to create follow relationship');
        }

        return result.id;
      }
    );
  }

  /**
   * Delete follow relationship
   */
  async delete(id: string): Promise<void> {
    return withObservability(
      this.context,
      'follow.delete',
      async () => {
        const supabase = await createClient();
        const { error } = await supabase
          .from('user_follows')
          .delete()
          .eq('id', id);

        if (error) {
          throw handleDatabaseError(error);
        }
      }
    );
  }
}

// =============================================================================
// Legacy Function Exports (for backward compatibility)
// =============================================================================

/**
 * Checks if a follow relationship exists
 * @deprecated Use FollowRepository class instead
 */
export async function checkFollowExists(
  followerId: string,
  followingId: string
): Promise<boolean> {
  const result = await checkRelationshipExists('user_follows', {
    follower_id: followerId,
    following_id: followingId,
  });
  return result.exists;
}

/**
 * Gets the follow relationship ID if it exists
 * @deprecated Use FollowRepository class instead
 */
export async function getFollowId(
  followerId: string,
  followingId: string
): Promise<string | null> {
  const result = await checkRelationshipExists('user_follows', {
    follower_id: followerId,
    following_id: followingId,
  });
  return result.id;
}

/**
 * Creates a follow relationship
 * @deprecated Use FollowRepository class instead
 */
export async function createFollow(
  followerId: string,
  followingId: string
): Promise<void> {
  if (followerId === followingId) {
    throw new DatabaseError('Cannot follow yourself');
  }

  const supabase = await createClient();

  const { error } = await supabase.from('user_follows').insert({
    follower_id: followerId,
    following_id: followingId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Deletes a follow relationship
 * @deprecated Use FollowRepository class instead
 */
export async function deleteFollow(followId: string): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from('user_follows').delete().eq('id', followId);

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Gets followers of a user
 */
export async function getFollowers(
  userId: string,
  options: NormalizedPaginationOptions
): Promise<ProfileWithFollowTimestamp[]> {
  const supabase = await createClient();
  
  const query = supabase
    .from('user_follows')
    .select(FOLLOW_WITH_FOLLOWER_SELECT)
    .eq('following_id', userId);

  const builtQuery = buildPaginatedQuery(query, {
    pagination: options,
    orderBy: { column: 'created_at', ascending: false },
  });

  const { data, error } = await builtQuery;

  if (error) {
    throw handleDatabaseError(error);
  }

  return transformNestedData(data, (follow: any) => ({
    ...follow.profiles,
    followed_at: follow.created_at,
  })) as ProfileWithFollowTimestamp[];
}

/**
 * Gets users that a user is following
 */
export async function getFollowing(
  userId: string,
  options: NormalizedPaginationOptions
): Promise<ProfileWithFollowTimestamp[]> {
  const supabase = await createClient();
  
  const query = supabase
    .from('user_follows')
    .select(FOLLOW_WITH_FOLLOWING_SELECT)
    .eq('follower_id', userId);

  const builtQuery = buildPaginatedQuery(query, {
    pagination: options,
    orderBy: { column: 'created_at', ascending: false },
  });

  const { data, error } = await builtQuery;

  if (error) {
    throw handleDatabaseError(error);
  }

  return transformNestedData(data, (follow: any) => ({
    ...follow.profiles,
    followed_at: follow.created_at,
  })) as ProfileWithFollowTimestamp[];
}

/**
 * Increments follower count for a user
 * @deprecated Use RPCService instead
 */
export async function incrementFollowerCount(userId: string): Promise<void> {
  await incrementUserFollowers(userId);
}

/**
 * Decrements follower count for a user
 * @deprecated Use RPCService instead
 */
export async function decrementFollowerCount(userId: string): Promise<void> {
  await decrementUserFollowers(userId);
}

/**
 * Increments following count for a user
 * @deprecated Use RPCService instead
 */
export async function incrementFollowingCount(userId: string): Promise<void> {
  await incrementUserFollowing(userId);
}

/**
 * Decrements following count for a user
 * @deprecated Use RPCService instead
 */
export async function decrementFollowingCount(userId: string): Promise<void> {
  await decrementUserFollowing(userId);
}
