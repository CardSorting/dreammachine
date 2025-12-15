'use server';

import { getErrorMessage } from '@/lib/neon/utils/errors';
import * as socialService from '@/lib/neon/services/socialService';
import { revalidatePath } from 'next/cache';
import type { Profile, StoryComment } from '@/lib/neon/types';
import { convertProfileToUserProfile } from '@/lib/neon/utils/converters';
import type { UserProfile } from '@/types';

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
): Promise<{ users: Array<Profile & { liked_at: string }>; error: string | null }> {
  try {
    const users = await socialService.getStoryLikesWithUsers(storyId, limit);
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
    const rawComment = await socialService.addComment(storyId, content.trim(), parentId);
    if (!rawComment) {
      return { comment: null, error: 'Failed to create comment' };
    }
    // Transform database format to app format
    const comment: StoryComment = {
      id: rawComment.id,
      storyId: rawComment.story_id,
      userId: rawComment.user_id,
      content: rawComment.content,
      parentId: rawComment.parent_id || undefined,
      createdAt: rawComment.created_at,
      updatedAt: rawComment.updated_at,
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
    const rawComments = await socialService.getCommentsForStory(storyId, limit);
    // Transform database format to app format
    const comments: StoryComment[] = rawComments.map((comment: any) => ({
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
    }));
    return { comments, error: null };
  } catch (error: unknown) {
    return { comments: [], error: getErrorMessage(error) };
  }
}

export async function updateCommentAction(
  commentId: string,
  content: string
): Promise<{ comment: StoryComment | null; error: string | null }> {
  try {
    if (!content.trim()) {
      return { comment: null, error: 'Comment cannot be empty' };
    }
    const comment = await socialService.updateCommentForStory(commentId, content.trim());
    revalidatePath('/feed');
    return { comment, error: null };
  } catch (error: unknown) {
    return { comment: null, error: getErrorMessage(error) };
  }
}

export async function deleteCommentAction(
  commentId: string,
  storyId: string
): Promise<{ error: string | null }> {
  try {
    await socialService.deleteCommentForStory(commentId, storyId);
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
    const isFollowing = await socialService.isFollowingUser(userId);
    return { isFollowing, error: null };
  } catch (error: unknown) {
    return { isFollowing: false, error: getErrorMessage(error) };
  }
}

export async function getUserFollowersAction(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<{ followers: Array<Profile & { followed_at: string }>; error: string | null }> {
  try {
    const followers = await socialService.getFollowersForUser(userId, limit);
    return { followers, error: null };
  } catch (error: unknown) {
    return { followers: [], error: getErrorMessage(error) };
  }
}

export async function getUserFollowingAction(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<{ following: Array<Profile & { followed_at: string }>; error: string | null }> {
  try {
    const following = await socialService.getFollowingForUser(userId, limit);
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
    const stories = await socialService.getUserBookmarkedStories(limit);
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

// Note: Feed-related actions will be implemented in feed service
// These methods are placeholders for now
