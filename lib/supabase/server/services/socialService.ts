/**
 * Server-side social service
 * 
 * This service provides server-side operations for social interactions:
 * likes, comments, follows, and bookmarks.
 * All operations use the server Supabase client and can only be used in
 * Server Components, Server Actions, and Route Handlers.
 */

import * as socialQueries from '../queries/social';
import * as feedQueries from '../queries/feed';
import { requireServerUserId } from '../../auth/server';
import type { Database } from '../../types';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];
type StoryCommentRow = Database['public']['Tables']['story_comments']['Row'];

// ============================================================================
// Story Likes
// ============================================================================

/**
 * Toggle like on a story
 * 
 * @param storyId - Story ID
 * @returns true if liked, false if unliked
 */
export async function toggleStoryLike(storyId: string): Promise<boolean> {
  const userId = await requireServerUserId();
  return socialQueries.toggleStoryLike(storyId, userId);
}

/**
 * Check if current user has liked a story
 * 
 * @param storyId - Story ID
 * @returns true if liked, false otherwise
 */
export async function hasLikedStory(storyId: string): Promise<boolean> {
  const userId = await requireServerUserId();
  return socialQueries.hasUserLikedStory(storyId, userId);
}

/**
 * Get users who liked a story
 * 
 * @param storyId - Story ID
 * @param limit - Maximum number of users to return
 * @returns Array of user profiles who liked the story
 */
export async function getStoryLikes(
  storyId: string,
  limit: number = 50
): Promise<Array<ProfileRow & { liked_at: string }>> {
  return socialQueries.getStoryLikes(storyId, limit);
}

// ============================================================================
// Story Comments
// ============================================================================

/**
 * Add a comment to a story
 * 
 * @param storyId - Story ID
 * @param content - Comment content
 * @param parentId - Optional parent comment ID for replies
 * @returns Created comment with user info
 */
export async function addStoryComment(
  storyId: string,
  content: string,
  parentId?: string
): Promise<StoryCommentRow & { user: ProfileRow }> {
  const userId = await requireServerUserId();
  return socialQueries.addStoryComment(storyId, userId, content, parentId);
}

/**
 * Get comments for a story
 * 
 * @param storyId - Story ID
 * @param limit - Maximum number of comments to return
 * @param offset - Number of comments to skip
 * @returns Array of comments with user info and nested replies
 */
export async function getStoryComments(
  storyId: string,
  limit: number = 50,
  offset: number = 0
): Promise<Array<StoryCommentRow & { user: ProfileRow; replies?: StoryCommentRow[] }>> {
  return socialQueries.getStoryComments(storyId, limit, offset);
}

/**
 * Update a comment
 * 
 * @param commentId - Comment ID
 * @param content - New comment content
 * @returns Updated comment
 */
export async function updateStoryComment(
  commentId: string,
  content: string
): Promise<StoryCommentRow> {
  const userId = await requireServerUserId();
  return socialQueries.updateStoryComment(commentId, userId, content);
}

/**
 * Delete a comment
 * 
 * @param commentId - Comment ID
 */
export async function deleteStoryComment(commentId: string): Promise<void> {
  const userId = await requireServerUserId();
  return socialQueries.deleteStoryComment(commentId, userId);
}

// ============================================================================
// User Follows
// ============================================================================

/**
 * Toggle follow relationship
 * 
 * @param followingId - User ID of the user to follow/unfollow
 * @returns true if following, false if unfollowed
 */
export async function toggleFollow(followingId: string): Promise<boolean> {
  const followerId = await requireServerUserId();
  return socialQueries.toggleFollow(followerId, followingId);
}

/**
 * Check if current user is following another user
 * 
 * @param followingId - User ID to check
 * @returns true if following, false otherwise
 */
export async function isFollowing(followingId: string): Promise<boolean> {
  const followerId = await requireServerUserId();
  return socialQueries.isFollowing(followerId, followingId);
}

/**
 * Get followers of a user
 * 
 * @param userId - User ID
 * @param limit - Maximum number of followers to return
 * @param offset - Number of followers to skip
 * @returns Array of follower profiles
 */
export async function getUserFollowers(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<Array<ProfileRow & { followed_at: string }>> {
  return socialQueries.getUserFollowers(userId, limit, offset);
}

/**
 * Get users that a user is following
 * 
 * @param userId - User ID
 * @param limit - Maximum number of users to return
 * @param offset - Number of users to skip
 * @returns Array of followed user profiles
 */
export async function getUserFollowing(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<Array<ProfileRow & { followed_at: string }>> {
  return socialQueries.getUserFollowing(userId, limit, offset);
}

// ============================================================================
// Story Bookmarks
// ============================================================================

/**
 * Toggle bookmark on a story
 * 
 * @param storyId - Story ID
 * @returns true if bookmarked, false if unbookmarked
 */
export async function toggleStoryBookmark(storyId: string): Promise<boolean> {
  const userId = await requireServerUserId();
  return socialQueries.toggleStoryBookmark(storyId, userId);
}

/**
 * Check if current user has bookmarked a story
 * 
 * @param storyId - Story ID
 * @returns true if bookmarked, false otherwise
 */
export async function hasBookmarkedStory(storyId: string): Promise<boolean> {
  const userId = await requireServerUserId();
  return socialQueries.hasUserBookmarkedStory(storyId, userId);
}

/**
 * Get bookmarked stories for current user
 * 
 * @param limit - Maximum number of stories to return
 * @param offset - Number of stories to skip
 * @returns Array of bookmarked stories
 */
export async function getBookmarkedStories(
  limit: number = 50,
  offset: number = 0
): Promise<Array<any>> {
  const userId = await requireServerUserId();
  return socialQueries.getUserBookmarks(userId, limit, offset);
}

// ============================================================================
// Feed
// ============================================================================

/**
 * Get trending stories
 * 
 * @param limit - Maximum number of stories to return
 * @param offset - Number of stories to skip
 * @returns Array of trending stories
 */
export async function getTrendingStories(
  limit: number = 20,
  offset: number = 0
): Promise<feedQueries.FeedStory[]> {
  return feedQueries.getTrendingStories({ limit, offset });
}

/**
 * Get stories from followed users
 * 
 * @param limit - Maximum number of stories to return
 * @param offset - Number of stories to skip
 * @returns Array of stories from followed users
 */
export async function getFollowingFeed(
  limit: number = 20,
  offset: number = 0
): Promise<feedQueries.FeedStory[]> {
  const userId = await requireServerUserId();
  return feedQueries.getFollowingFeed(userId, { limit, offset });
}

/**
 * Get personalized "For You" feed
 * 
 * @param limit - Maximum number of stories to return
 * @param offset - Number of stories to skip
 * @returns Array of personalized stories
 */
export async function getFeedStories(
  limit: number = 20,
  offset: number = 0
): Promise<feedQueries.FeedStory[]> {
  const userId = await requireServerUserId();
  return feedQueries.getFeedStories(userId, { limit, offset });
}

/**
 * Get personalized "For You" feed including images
 * 
 * @param limit - Maximum number of items to return
 * @param offset - Number of items to skip
 * @returns Array of mixed feed items (stories and images)
 */
export async function getFeedWithImages(
  limit: number = 20,
  offset: number = 0
): Promise<Array<feedQueries.FeedStory | feedQueries.FeedImagePost>> {
  const userId = await requireServerUserId();
  return feedQueries.getFeedWithImages(userId, { limit, offset });
}

/**
 * Get trending image posts
 * 
 * @param limit - Maximum number of images to return
 * @param offset - Number of images to skip
 * @returns Array of trending image posts
 */
export async function getTrendingImagePosts(
  limit: number = 20,
  offset: number = 0
): Promise<feedQueries.FeedImagePost[]> {
  return feedQueries.getTrendingImagePosts({ limit, offset });
}

/**
 * Get image posts from followed users
 * 
 * @param limit - Maximum number of images to return
 * @param offset - Number of images to skip
 * @returns Array of image posts from followed users
 */
export async function getFollowingImagePosts(
  limit: number = 20,
  offset: number = 0
): Promise<feedQueries.FeedImagePost[]> {
  const userId = await requireServerUserId();
  return feedQueries.getFollowingImagePosts(userId, { limit, offset });
}

/**
 * Get public profile by user ID
 * 
 * @param userId - User ID
 * @returns Public profile, or null if not found
 */
export async function getPublicProfile(userId: string): Promise<ProfileRow | null> {
  return feedQueries.getPublicProfile(userId);
}

/**
 * Get public stories by user ID
 * 
 * @param userId - User ID
 * @param limit - Maximum number of stories to return
 * @param offset - Number of stories to skip
 * @returns Array of public stories by the user
 */
export async function getUserPublicStories(
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<feedQueries.FeedStory[]> {
  return feedQueries.getUserPublicStories(userId, { limit, offset });
}
