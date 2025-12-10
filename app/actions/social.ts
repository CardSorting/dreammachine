'use server';

import { getErrorMessage } from '@/lib/supabase/errors';
import * as socialService from '@/lib/supabase/server/services/socialService';
import { revalidatePath } from 'next/cache';
import type { Database } from '@/lib/supabase/types';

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
    revalidatePath(`/stories/${storyId}`);
    revalidatePath('/feed');
    revalidatePath('/gallery');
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
): Promise<{ comment: (StoryCommentRow & { user: ProfileRow }) | null; error: string | null }> {
  try {
    if (!content.trim()) {
      return { comment: null, error: 'Comment cannot be empty' };
    }
    const comment = await socialService.addStoryComment(storyId, content.trim(), parentId);
    revalidatePath(`/stories/${storyId}`);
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
  comments: Array<StoryCommentRow & { user: ProfileRow; replies?: StoryCommentRow[] }>;
  error: string | null;
}> {
  try {
    const comments = await socialService.getStoryComments(storyId, limit, offset);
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
    revalidatePath(`/stories/${storyId}`);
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

// ============================================================================
// Profiles
// ============================================================================

export async function getPublicProfileAction(
  userId: string
): Promise<{ profile: ProfileRow | null; error: string | null }> {
  try {
    const profile = await socialService.getPublicProfile(userId);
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
