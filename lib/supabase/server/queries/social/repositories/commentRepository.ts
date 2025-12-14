/**
 * Comment Repository
 *
 * Data access layer for story comment operations.
 * Handles all database queries related to story comments.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError, NotFoundError } from '../../../../errors';
import { incrementStoryComments, decrementStoryComments } from '../utils';
import {
  COMMENT_WITH_PROFILE_SELECT,
  type CommentWithUser,
  type CommentWithReplies,
  type NormalizedPaginationOptions,
} from '../types';
import { normalizePaginationOptions } from '../utils';
import { buildPaginatedQuery, transformProfileJoin } from '../core/queryBuilder';

// =============================================================================
// Repository Functions
// =============================================================================

/**
 * Creates a new comment on a story
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @param content - Comment content
 * @param parentId - Optional parent comment ID for replies
 * @returns Created comment with user profile
 * @throws {DatabaseError} If creation fails
 */
export async function createComment(
  storyId: string,
  userId: string,
  content: string,
  parentId?: string
): Promise<CommentWithUser> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_comments')
    .insert({
      story_id: storyId,
      user_id: userId,
      content: content.trim(),
      parent_id: parentId || null,
    })
    .select(COMMENT_WITH_PROFILE_SELECT)
    .single();

  if (error) {
    throw handleDatabaseError(error);
  }

  if (!data) {
    throw new Error('Failed to create comment');
  }

  // Transform the response to match our type
  const transformed = transformProfileJoin(data, 'user');
  return transformed?.[0] as CommentWithUser;
}

/**
 * Gets top-level comments for a story (no parent)
 *
 * @param storyId - Story ID
 * @param options - Pagination options
 * @returns Array of top-level comments with user profiles
 * @throws {DatabaseError} If query fails
 */
export async function getTopLevelComments(
  storyId: string,
  options: NormalizedPaginationOptions
): Promise<CommentWithUser[]> {
  const supabase = await createClient();

  const query = supabase
    .from('story_comments')
    .select(COMMENT_WITH_PROFILE_SELECT)
    .eq('story_id', storyId)
    .is('parent_id', null);

  const builtQuery = buildPaginatedQuery(query, {
    pagination: options,
    orderBy: { column: 'created_at', ascending: false },
  });

  const { data, error } = await builtQuery;

  if (error) {
    throw handleDatabaseError(error);
  }

  // Transform the response
  return transformProfileJoin(data, 'user') as CommentWithUser[];
}

/**
 * Gets replies for a set of parent comments
 *
 * @param parentIds - Array of parent comment IDs
 * @returns Array of replies with user profiles, grouped by parent
 * @throws {DatabaseError} If query fails
 */
export async function getCommentReplies(
  parentIds: string[]
): Promise<Map<string, CommentWithUser[]>> {
  if (parentIds.length === 0) {
    return new Map();
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_comments')
    .select(COMMENT_WITH_PROFILE_SELECT)
    .in('parent_id', parentIds)
    .order('created_at', { ascending: true });

  if (error) {
    throw handleDatabaseError(error);
  }

  // Transform and group replies by parent comment
  const transformedReplies = transformProfileJoin(data, 'user') as CommentWithUser[];
  const repliesByParent = new Map<string, CommentWithUser[]>();
  
  transformedReplies.forEach((reply) => {
    const parentId = reply.parent_id!;
    if (!repliesByParent.has(parentId)) {
      repliesByParent.set(parentId, []);
    }
    repliesByParent.get(parentId)!.push(reply);
  });

  return repliesByParent;
}

/**
 * Gets a comment by ID
 *
 * @param commentId - Comment ID
 * @returns Comment with user profile, or null if not found
 * @throws {DatabaseError} If query fails
 */
export async function getCommentById(commentId: string): Promise<CommentWithUser | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_comments')
    .select(COMMENT_WITH_PROFILE_SELECT)
    .eq('id', commentId)
    .maybeSingle();

  if (error) {
    throw handleDatabaseError(error);
  }

  if (!data) {
    return null;
  }

  const transformed = transformProfileJoin(data, 'user');
  return transformed?.[0] as CommentWithUser | null;
}

/**
 * Updates a comment
 *
 * @param commentId - Comment ID
 * @param userId - User ID (must be comment owner)
 * @param content - New comment content
 * @returns Updated comment
 * @throws {DatabaseError} If update fails
 * @throws {NotFoundError} If comment not found
 */
export async function updateComment(
  commentId: string,
  userId: string,
  content: string
): Promise<CommentWithUser> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_comments')
    .update({ content: content.trim() })
    .eq('id', commentId)
    .eq('user_id', userId)
    .select(COMMENT_WITH_PROFILE_SELECT)
    .single();

  if (error) {
    throw handleDatabaseError(error);
  }

  if (!data) {
    throw new NotFoundError('Comment not found', 'comment', commentId);
  }

  const transformed = transformProfileJoin(data, 'user');
  return transformed?.[0] as CommentWithUser;
}

/**
 * Gets story ID for a comment (used for count decrement)
 *
 * @param commentId - Comment ID
 * @param userId - User ID (must be comment owner)
 * @returns Story ID
 * @throws {DatabaseError} If query fails
 * @throws {NotFoundError} If comment not found
 */
export async function getCommentStoryId(
  commentId: string,
  userId: string
): Promise<string> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('story_comments')
    .select('story_id')
    .eq('id', commentId)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      throw new NotFoundError('Comment not found', 'comment', commentId);
    }
    throw handleDatabaseError(error);
  }

  if (!data) {
    throw new NotFoundError('Comment not found', 'comment', commentId);
  }

  return data.story_id;
}

/**
 * Deletes a comment
 *
 * @param commentId - Comment ID
 * @param userId - User ID (must be comment owner)
 * @throws {DatabaseError} If deletion fails
 */
export async function deleteComment(commentId: string, userId: string): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase
    .from('story_comments')
    .delete()
    .eq('id', commentId)
    .eq('user_id', userId);

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Increments comment count for a story
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If operation fails
 */
export async function incrementCommentCount(storyId: string): Promise<void> {
  await incrementStoryComments(storyId);
}

/**
 * Decrements comment count for a story
 *
 * @param storyId - Story ID
 * @throws {DatabaseError} If operation fails
 */
export async function decrementCommentCount(storyId: string): Promise<void> {
  await decrementStoryComments(storyId);
}
