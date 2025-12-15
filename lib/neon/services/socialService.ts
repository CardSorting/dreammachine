/**
 * Social service for NeonDB
 * Handles likes, comments, bookmarks, and follows
 */

import {
  hasUserLikedStory,
  getLikeId,
  createLike,
  deleteLike,
  getStoryLikes,
  getStoryLikeCount,
  incrementStoryLikes,
  decrementStoryLikes,
  getStoryComments,
  createComment,
  updateComment,
  deleteComment,
  getStoryCommentCount,
  incrementStoryComments,
  decrementStoryComments,
  hasUserBookmarkedStory,
  createBookmark,
  deleteBookmark,
  getUserBookmarks,
  incrementStoryBookmarks,
  decrementStoryBookmarks,
  isFollowing,
  createFollow,
  deleteFollow,
  getUserFollowers,
  getUserFollowing,
  incrementUserFollowers,
  decrementUserFollowers,
  incrementUserFollowing,
  decrementUserFollowing,
} from '../queries/social';
import { requireUserId } from '../auth/session';

// ============================================================================
// Story Likes
// ============================================================================

/**
 * Toggle story like
 */
export async function toggleStoryLike(storyId: string): Promise<boolean> {
  const userId = await requireUserId();
  const liked = await hasUserLikedStory(storyId, userId);

  if (liked) {
    await deleteLike(storyId, userId);
    await decrementStoryLikes(storyId);
    return false;
  } else {
    await createLike({
      story_id: storyId,
      user_id: userId,
    });
    await incrementStoryLikes(storyId);
    return true;
  }
}

/**
 * Check if current user has liked a story
 */
export async function hasLikedStory(storyId: string): Promise<boolean> {
  const userId = await requireUserId();
  return hasUserLikedStory(storyId, userId);
}

/**
 * Get story likes with user profiles
 */
export async function getStoryLikesWithUsers(storyId: string, limit: number = 50) {
  return getStoryLikes(storyId, limit);
}

// ============================================================================
// Story Comments
// ============================================================================

/**
 * Get comments for a story
 */
export async function getCommentsForStory(storyId: string, limit: number = 50) {
  return getStoryComments(storyId, limit);
}

/**
 * Add a comment to a story
 */
export async function addComment(storyId: string, content: string, parentId?: string) {
  const userId = await requireUserId();
  const comment = await createComment({
    story_id: storyId,
    user_id: userId,
    content,
    parent_id: parentId || null,
  });
  await incrementStoryComments(storyId);
  return comment;
}

/**
 * Update a comment
 */
export async function updateCommentForStory(commentId: string, content: string) {
  const userId = await requireUserId();
  return updateComment(commentId, content, userId);
}

/**
 * Delete a comment
 */
export async function deleteCommentForStory(commentId: string, storyId: string) {
  const userId = await requireUserId();
  await deleteComment(commentId, userId);
  await decrementStoryComments(storyId);
}

// ============================================================================
// Story Bookmarks
// ============================================================================

/**
 * Toggle story bookmark
 */
export async function toggleStoryBookmark(storyId: string): Promise<boolean> {
  const userId = await requireUserId();
  const bookmarked = await hasUserBookmarkedStory(storyId, userId);

  if (bookmarked) {
    await deleteBookmark(storyId, userId);
    await decrementStoryBookmarks(storyId);
    return false;
  } else {
    await createBookmark({
      story_id: storyId,
      user_id: userId,
    });
    await incrementStoryBookmarks(storyId);
    return true;
  }
}

/**
 * Check if current user has bookmarked a story
 */
export async function hasBookmarkedStory(storyId: string): Promise<boolean> {
  const userId = await requireUserId();
  return hasUserBookmarkedStory(storyId, userId);
}

/**
 * Get user bookmarks
 */
export async function getUserBookmarkedStories(limit: number = 50) {
  const userId = await requireUserId();
  return getUserBookmarks(userId, limit);
}

// ============================================================================
// User Follows
// ============================================================================

/**
 * Toggle follow relationship
 */
export async function toggleFollow(followingId: string): Promise<boolean> {
  const followerId = await requireUserId();
  const following = await isFollowing(followerId, followingId);

  if (following) {
    await deleteFollow(followerId, followingId);
    await decrementUserFollowers(followingId);
    await decrementUserFollowing(followerId);
    return false;
  } else {
    await createFollow({
      follower_id: followerId,
      following_id: followingId,
    });
    await incrementUserFollowers(followingId);
    await incrementUserFollowing(followerId);
    return true;
  }
}

/**
 * Check if current user is following another user
 */
export async function isFollowingUser(userId: string): Promise<boolean> {
  const currentUserId = await requireUserId();
  return isFollowing(currentUserId, userId);
}

/**
 * Get user followers
 */
export async function getFollowersForUser(userId: string, limit: number = 50) {
  return getUserFollowers(userId, limit);
}

/**
 * Get users that a user is following
 */
export async function getFollowingForUser(userId: string, limit: number = 50) {
  return getUserFollowing(userId, limit);
}
