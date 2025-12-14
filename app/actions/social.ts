'use server';

import { getErrorMessage } from '@/lib/supabase/errors';
import * as socialService from '@/lib/supabase/server/services/socialService';
import { revalidatePath } from 'next/cache';
import type { Database } from '@/lib/supabase/types';
import type { StoryComment, UserProfile } from '@/types';
import { convertProfileRowToUserProfile } from '@/lib/supabase/shared/converters';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];
type StoryCommentRow = Database['public']['Tables']['story_comments']['Row'];

// ============================================================================
// Story Likes
// ============================================================================

export async function toggleStoryLikeAction(
  storyId: string
): Promise<{ isLiked: boolean; error: string | null }> {
  try {
    const isLiked = await socialService.toggleStoryLike(storyId);
    revalidatePath('/feed');
    return { isLiked, error: null };
  } catch (error: unknown) {
    return { isLiked: false, error: getErrorMessage(error) };
  }
}

export async function hasLikedStoryAction(
  storyId: string
): Promise<{ isLiked: boolean; error: string | null }> {
  try {
    const isLiked = await socialService.hasLikedStory(storyId);
    return { isLiked, error: null };
  } catch (error: unknown) {
    return { isLiked: false, error: getErrorMessage(error) };
  }
}

export async function getStoryLikesAction(
  storyId: string,
  limit: number = 50
): Promise<{ users: Array<ProfileRow & { liked_at: string }>; error: string | null }> {
  try {
    const users = await socialService.getStoryLikes(storyId, limit);
    return { users, error: null };
  } catch (error: unknown) {
    return { users: [], error: getErrorMessage(error) };
  }
}

// ============================================================================
// Story Comments
// ============================================================================

export async function addCommentAction(
  storyId: string,
  content: string,
  parentId?: string
): Promise<{ comment: StoryComment | null; error: string | null }> {
  try {
    if (!content.trim()) {
      return { comment: null, error: 'Comment cannot be empty' };
    }
    const rawComment = await socialService.addStoryComment(storyId, content.trim(), parentId);
    if (!rawComment) {
      return { comment: null, error: 'Failed to create comment' };
    }
    // Transform snake_case to camelCase
    const comment: StoryComment = {
      id: rawComment.id,
      storyId: rawComment.story_id,
      userId: rawComment.user_id,
      content: rawComment.content,
      parentId: rawComment.parent_id || undefined,
      createdAt: rawComment.created_at,
      updatedAt: rawComment.updated_at,
      user: rawComment.user ? {
        id: rawComment.user.id,
        fullName: rawComment.user.full_name || '',
        avatarUrl: rawComment.user.avatar_url || undefined,
        username: rawComment.user.username || undefined,
      } : undefined,
    };
    revalidatePath('/feed');
    return { comment, error: null };
  } catch (error: unknown) {
    return { comment: null, error: getErrorMessage(error) };
  }
}

export async function getStoryCommentsAction(
  storyId: string,
  limit: number = 50,
  offset: number = 0
): Promise<{
  comments: StoryComment[];
  error: string | null;
}> {
  try {
    const rawComments = await socialService.getStoryComments(storyId, limit, offset);
    // Transform snake_case to camelCase
    const comments: StoryComment[] = rawComments.map((comment) => ({
      id: comment.id,
      storyId: comment.story_id,
      userId: comment.user_id,
      content: comment.content,
      parentId: comment.parent_id || undefined,
      createdAt: comment.created_at,
      updatedAt: comment.updated_at,
      user: comment.user ? {
        id: comment.user.id,
        fullName: comment.user.full_name || '',
        avatarUrl: comment.user.avatar_url || undefined,
        username: comment.user.username || undefined,
      } : undefined,
      replies: comment.replies?.map((reply) => ({
        id: reply.id,
        storyId: reply.story_id,
        userId: reply.user_id,
        content: reply.content,
        parentId: reply.parent_id || undefined,
        createdAt: reply.created_at,
        updatedAt: reply.updated_at,
        user: undefined, // Replies don't have user data in the current query
      })),
    }));
    return { comments, error: null };
  } catch (error: unknown) {
    return { comments: [], error: getErrorMessage(error) };
  }
}

export async function updateCommentAction(
  commentId: string,
  content: string
): Promise<{ comment: StoryCommentRow | null; error: string | null }> {
  try {
    if (!content.trim()) {
      return { comment: null, error: 'Comment cannot be empty' };
    }
    const comment = await socialService.updateStoryComment(commentId, content.trim());
    revalidatePath('/feed');
    return { comment, error: null };
  } catch (error: unknown) {
    return { comment: null, error: getErrorMessage(error) };
  }
}

export async function deleteCommentAction(
  commentId: string
): Promise<{ error: string | null }> {
  try {
    await socialService.deleteStoryComment(commentId);
    revalidatePath('/feed');
    return { error: null };
  } catch (error: unknown) {
    return { error: getErrorMessage(error) };
  }
}

// ============================================================================
// User Follows
// ============================================================================

export async function toggleFollowAction(
  userId: string
): Promise<{ isFollowing: boolean; error: string | null }> {
  try {
    const isFollowing = await socialService.toggleFollow(userId);
    revalidatePath(`/profile/${userId}`);
    revalidatePath('/feed');
    return { isFollowing, error: null };
  } catch (error: unknown) {
    return { isFollowing: false, error: getErrorMessage(error) };
  }
}

export async function isFollowingAction(
  userId: string
): Promise<{ isFollowing: boolean; error: string | null }> {
  try {
    const isFollowing = await socialService.isFollowing(userId);
    return { isFollowing, error: null };
  } catch (error: unknown) {
    return { isFollowing: false, error: getErrorMessage(error) };
  }
}

export async function getUserFollowersAction(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<{ followers: Array<ProfileRow & { followed_at: string }>; error: string | null }> {
  try {
    const followers = await socialService.getUserFollowers(userId, limit, offset);
    return { followers, error: null };
  } catch (error: unknown) {
    return { followers: [], error: getErrorMessage(error) };
  }
}

export async function getUserFollowingAction(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<{ following: Array<ProfileRow & { followed_at: string }>; error: string | null }> {
  try {
    const following = await socialService.getUserFollowing(userId, limit, offset);
    return { following, error: null };
  } catch (error: unknown) {
    return { following: [], error: getErrorMessage(error) };
  }
}

// ============================================================================
// Story Bookmarks
// ============================================================================

export async function toggleBookmarkAction(
  storyId: string
): Promise<{ isBookmarked: boolean; error: string | null }> {
  try {
    const isBookmarked = await socialService.toggleStoryBookmark(storyId);
    revalidatePath('/feed');
    revalidatePath('/bookmarks');
    revalidatePath('/feed');
    return { isBookmarked, error: null };
  } catch (error: unknown) {
    return { isBookmarked: false, error: getErrorMessage(error) };
  }
}

export async function hasBookmarkedStoryAction(
  storyId: string
): Promise<{ isBookmarked: boolean; error: string | null }> {
  try {
    const isBookmarked = await socialService.hasBookmarkedStory(storyId);
    return { isBookmarked, error: null };
  } catch (error: unknown) {
    return { isBookmarked: false, error: getErrorMessage(error) };
  }
}

export async function getBookmarkedStoriesAction(
  limit: number = 50,
  offset: number = 0
): Promise<{ stories: any[]; error: string | null }> {
  try {
    const stories = await socialService.getBookmarkedStories(limit, offset);
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

// ============================================================================
// Feed
// ============================================================================

export async function getFeedStoriesAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ stories: any[]; error: string | null }> {
  try {
    const stories = await socialService.getFeedStories(limit, offset);
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

export async function getTrendingStoriesAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ stories: any[]; error: string | null }> {
  try {
    const stories = await socialService.getTrendingStories(limit, offset);
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

export async function getFollowingFeedAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ stories: any[]; error: string | null }> {
  try {
    const stories = await socialService.getFollowingFeed(limit, offset);
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

export async function getFeedWithImagesAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ items: any[]; error: string | null }> {
  try {
    const items = await socialService.getFeedWithImages(limit, offset);
    return { items, error: null };
  } catch (error: unknown) {
    return { items: [], error: getErrorMessage(error) };
  }
}

export async function getTrendingImagePostsAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ images: any[]; error: string | null }> {
  try {
    const images = await socialService.getTrendingImagePosts(limit, offset);
    return { images, error: null };
  } catch (error: unknown) {
    return { images: [], error: getErrorMessage(error) };
  }
}

export async function getFollowingImagePostsAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ images: any[]; error: string | null }> {
  try {
    const images = await socialService.getFollowingImagePosts(limit, offset);
    return { images, error: null };
  } catch (error: unknown) {
    return { images: [], error: getErrorMessage(error) };
  }
}

// ============================================================================
// Profiles
// ============================================================================

export async function getPublicProfileAction(
  userId: string
): Promise<{ profile: UserProfile | null; error: string | null }> {
  try {
    const profileRow = await socialService.getPublicProfile(userId);
    if (!profileRow) {
      return { profile: null, error: null };
    }
    const profile = convertProfileRowToUserProfile(profileRow);
    return { profile, error: null };
  } catch (error: unknown) {
    return { profile: null, error: getErrorMessage(error) };
  }
}

export async function getUserPublicStoriesAction(
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<{ stories: any[]; error: string | null }> {
  try {
    const stories = await socialService.getUserPublicStories(userId, limit, offset);
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

// ============================================================================
// Image Posts
// ============================================================================

export async function getUserImagePostsAction(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<{ images: any[]; error: string | null }> {
  try {
    const imageService = await import('@/lib/supabase/server/services/imageService');
    const images = await imageService.getUserImagePosts(userId, limit, offset);
    return { images, error: null };
  } catch (error: unknown) {
    return { images: [], error: getErrorMessage(error) };
  }
}
