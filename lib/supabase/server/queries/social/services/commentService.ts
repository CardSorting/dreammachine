/**
 * Comment Service
 *
 * Business logic layer for story comment operations.
 * Composes repository functions with business rules and transformations.
 */

import {
  createComment,
  getTopLevelComments,
  getCommentReplies,
  getCommentById,
  updateComment,
  getCommentStoryId,
  deleteComment,
  incrementCommentCount,
  decrementCommentCount,
} from '../repositories/commentRepository';
import { normalizePaginationOptions } from '../utils';
import type { CommentWithUser, CommentWithReplies, SocialPaginationOptions } from '../types';

// =============================================================================
// Service Functions
// =============================================================================

/**
 * Adds a comment to a story
 *
 * @param storyId - Story ID
 * @param userId - User ID
 * @param content - Comment content
 * @param parentId - Optional parent comment ID for replies
 * @returns Created comment with user info
 * @throws {DatabaseError} If creation fails
 */
export async function addStoryComment(
  storyId: string,
  userId: string,
  content: string,
  parentId?: string
): Promise<CommentWithUser> {
  // Create the comment
  const comment = await createComment(storyId, userId, content, parentId);

  // Increment comment count (only for top-level comments)
  if (!parentId) {
    await incrementCommentCount(storyId);
  }

  return comment;
}

/**
 * Gets comments for a story with nested replies
 *
 * @param storyId - Story ID
 * @param limit - Maximum number of comments to return
 * @param offset - Number of comments to skip
 * @returns Array of comments with user info and nested replies
 * @throws {DatabaseError} If query fails
 */
export async function getStoryComments(
  storyId: string,
  limit: number = 50,
  offset: number = 0
): Promise<CommentWithReplies[]> {
  const options = normalizePaginationOptions({ limit, offset });

  // Get top-level comments
  const comments = await getTopLevelComments(storyId, options);

  if (comments.length === 0) {
    return [];
  }

  // Get replies for each comment
  const commentIds = comments.map((c) => c.id);
  const repliesByParent = await getCommentReplies(commentIds);

  // Combine comments with their replies
  return comments.map((comment) => ({
    ...comment,
    replies: repliesByParent.get(comment.id) || [],
  }));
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
export async function updateStoryComment(
  commentId: string,
  userId: string,
  content: string
): Promise<CommentWithUser> {
  return updateComment(commentId, userId, content);
}

/**
 * Deletes a comment
 *
 * @param commentId - Comment ID
 * @param userId - User ID (must be comment owner)
 * @throws {DatabaseError} If deletion fails
 * @throws {NotFoundError} If comment not found
 */
export async function deleteStoryComment(
  commentId: string,
  userId: string
): Promise<void> {
  // Get story ID before deletion (for count decrement)
  const storyId = await getCommentStoryId(commentId, userId);

  // Get comment to check if it's a top-level comment
  const comment = await getCommentById(commentId);
  const isTopLevel = !comment?.parent_id;

  // Delete the comment
  await deleteComment(commentId, userId);

  // Decrement comment count (only for top-level comments)
  if (isTopLevel) {
    await decrementCommentCount(storyId);
  }
}
