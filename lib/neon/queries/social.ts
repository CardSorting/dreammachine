/**
 * Social queries for NeonDB
 * Handles likes, comments, bookmarks, and follows
 */

import { select, selectOne, insert, deleteRow, execute } from '../query-builder';
import { requireUserId } from '../auth/session';
import type {
  StoryLike,
  StoryComment,
  StoryBookmark,
  UserFollow,
  StoryLikeInsert,
  StoryCommentInsert,
  StoryBookmarkInsert,
  UserFollowInsert,
} from '../types';

// ============================================================================
// Story Likes
// ============================================================================

/**
 * Check if user has liked a story
 */
export async function hasUserLikedStory(storyId: string, userId: string): Promise<boolean> {
  const like = await selectOne<StoryLike>('story_likes', ['*'], {
    story_id: storyId,
    user_id: userId,
  });
  return like !== null;
}

/**
 * Get like ID if it exists
 */
export async function getLikeId(storyId: string, userId: string): Promise<string | null> {
  const like = await selectOne<StoryLike>('story_likes', ['id'], {
    story_id: storyId,
    user_id: userId,
  });
  return like?.id || null;
}

/**
 * Create a like
 */
export async function createLike(data: StoryLikeInsert): Promise<StoryLike> {
  return insert<StoryLike>('story_likes', data);
}

/**
 * Delete a like
 */
export async function deleteLike(storyId: string, userId: string): Promise<void> {
  await deleteRow('story_likes', { story_id: storyId, user_id: userId });
}

/**
 * Get story likes with user profiles
 */
export async function getStoryLikes(storyId: string, limit: number = 50) {
  return execute<{ id: string; email: string; username: string | null; full_name: string | null; avatar_url: string | null; liked_at: string }>(
    `
    SELECT 
      p.id,
      p.email,
      p.username,
      p.full_name,
      p.avatar_url,
      sl.created_at as liked_at
    FROM story_likes sl
    JOIN profiles p ON p.id = sl.user_id
    WHERE sl.story_id = $1
    ORDER BY sl.created_at DESC
    LIMIT $2
    `,
    [storyId, limit]
  );
}

/**
 * Get story like count
 */
export async function getStoryLikeCount(storyId: string): Promise<number> {
  const result = await execute<{ count: string }>(
    'SELECT COUNT(*) as count FROM story_likes WHERE story_id = $1',
    [storyId]
  );
  return parseInt(result[0]?.count || '0', 10);
}

/**
 * Increment story likes count
 */
export async function incrementStoryLikes(storyId: string): Promise<void> {
  await execute(
    'UPDATE stories SET like_count = like_count + 1 WHERE id = $1',
    [storyId]
  );
}

/**
 * Decrement story likes count
 */
export async function decrementStoryLikes(storyId: string): Promise<void> {
  await execute(
    'UPDATE stories SET like_count = GREATEST(like_count - 1, 0) WHERE id = $1',
    [storyId]
  );
}

// ============================================================================
// Story Comments
// ============================================================================

/**
 * Get comments for a story
 */
export async function getStoryComments(storyId: string, limit: number = 50) {
  return execute<StoryComment & { user: { id: string; username: string | null; full_name: string | null; avatar_url: string | null } }>(
    `
    SELECT 
      c.*,
      json_build_object(
        'id', p.id,
        'username', p.username,
        'full_name', p.full_name,
        'avatar_url', p.avatar_url
      ) as user
    FROM story_comments c
    JOIN profiles p ON p.id = c.user_id
    WHERE c.story_id = $1
    ORDER BY c.created_at DESC
    LIMIT $2
    `,
    [storyId, limit]
  );
}

/**
 * Create a comment
 */
export async function createComment(data: StoryCommentInsert): Promise<StoryComment> {
  return insert<StoryComment>('story_comments', data);
}

/**
 * Update a comment
 */
export async function updateComment(commentId: string, content: string, userId: string): Promise<StoryComment | null> {
  const result = await execute<StoryComment>(
    `
    UPDATE story_comments
    SET content = $1, updated_at = NOW()
    WHERE id = $2 AND user_id = $3
    RETURNING *
    `,
    [content, commentId, userId]
  );
  return result[0] || null;
}

/**
 * Delete a comment
 */
export async function deleteComment(commentId: string, userId: string): Promise<void> {
  await execute(
    'DELETE FROM story_comments WHERE id = $1 AND user_id = $2',
    [commentId, userId]
  );
}

/**
 * Get comment count for a story
 */
export async function getStoryCommentCount(storyId: string): Promise<number> {
  const result = await execute<{ count: string }>(
    'SELECT COUNT(*) as count FROM story_comments WHERE story_id = $1',
    [storyId]
  );
  return parseInt(result[0]?.count || '0', 10);
}

/**
 * Increment story comments count
 */
export async function incrementStoryComments(storyId: string): Promise<void> {
  await execute(
    'UPDATE stories SET comment_count = comment_count + 1 WHERE id = $1',
    [storyId]
  );
}

/**
 * Decrement story comments count
 */
export async function decrementStoryComments(storyId: string): Promise<void> {
  await execute(
    'UPDATE stories SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = $1',
    [storyId]
  );
}

// ============================================================================
// Story Bookmarks
// ============================================================================

/**
 * Check if user has bookmarked a story
 */
export async function hasUserBookmarkedStory(storyId: string, userId: string): Promise<boolean> {
  const bookmark = await selectOne<StoryBookmark>('story_bookmarks', ['*'], {
    story_id: storyId,
    user_id: userId,
  });
  return bookmark !== null;
}

/**
 * Create a bookmark
 */
export async function createBookmark(data: StoryBookmarkInsert): Promise<StoryBookmark> {
  return insert<StoryBookmark>('story_bookmarks', data);
}

/**
 * Delete a bookmark
 */
export async function deleteBookmark(storyId: string, userId: string): Promise<void> {
  await deleteRow('story_bookmarks', { story_id: storyId, user_id: userId });
}

/**
 * Get user bookmarks
 */
export async function getUserBookmarks(userId: string, limit: number = 50) {
  return execute(
    `
    SELECT s.*
    FROM stories s
    JOIN story_bookmarks sb ON sb.story_id = s.id
    WHERE sb.user_id = $1
    ORDER BY sb.created_at DESC
    LIMIT $2
    `,
    [userId, limit]
  );
}

/**
 * Increment story bookmarks count
 */
export async function incrementStoryBookmarks(storyId: string): Promise<void> {
  await execute(
    'UPDATE stories SET bookmark_count = bookmark_count + 1 WHERE id = $1',
    [storyId]
  );
}

/**
 * Decrement story bookmarks count
 */
export async function decrementStoryBookmarks(storyId: string): Promise<void> {
  await execute(
    'UPDATE stories SET bookmark_count = GREATEST(bookmark_count - 1, 0) WHERE id = $1',
    [storyId]
  );
}

// ============================================================================
// User Follows
// ============================================================================

/**
 * Check if user is following another user
 */
export async function isFollowing(followerId: string, followingId: string): Promise<boolean> {
  const follow = await selectOne<UserFollow>('user_follows', ['*'], {
    follower_id: followerId,
    following_id: followingId,
  });
  return follow !== null;
}

/**
 * Create a follow relationship
 */
export async function createFollow(data: UserFollowInsert): Promise<UserFollow> {
  return insert<UserFollow>('user_follows', data);
}

/**
 * Delete a follow relationship
 */
export async function deleteFollow(followerId: string, followingId: string): Promise<void> {
  await deleteRow('user_follows', {
    follower_id: followerId,
    following_id: followingId,
  });
}

/**
 * Get user followers
 */
export async function getUserFollowers(userId: string, limit: number = 50) {
  return execute(
    `
    SELECT p.*
    FROM profiles p
    JOIN user_follows uf ON uf.follower_id = p.id
    WHERE uf.following_id = $1
    ORDER BY uf.created_at DESC
    LIMIT $2
    `,
    [userId, limit]
  );
}

/**
 * Get users that a user is following
 */
export async function getUserFollowing(userId: string, limit: number = 50) {
  return execute(
    `
    SELECT p.*
    FROM profiles p
    JOIN user_follows uf ON uf.following_id = p.id
    WHERE uf.follower_id = $1
    ORDER BY uf.created_at DESC
    LIMIT $2
    `,
    [userId, limit]
  );
}

/**
 * Increment user followers count
 */
export async function incrementUserFollowers(userId: string): Promise<void> {
  await execute(
    'UPDATE profiles SET follower_count = follower_count + 1 WHERE id = $1',
    [userId]
  );
}

/**
 * Decrement user followers count
 */
export async function decrementUserFollowers(userId: string): Promise<void> {
  await execute(
    'UPDATE profiles SET follower_count = GREATEST(follower_count - 1, 0) WHERE id = $1',
    [userId]
  );
}

/**
 * Increment user following count
 */
export async function incrementUserFollowing(userId: string): Promise<void> {
  await execute(
    'UPDATE profiles SET following_count = following_count + 1 WHERE id = $1',
    [userId]
  );
}

/**
 * Decrement user following count
 */
export async function decrementUserFollowing(userId: string): Promise<void> {
  await execute(
    'UPDATE profiles SET following_count = GREATEST(following_count - 1, 0) WHERE id = $1',
    [userId]
  );
}
