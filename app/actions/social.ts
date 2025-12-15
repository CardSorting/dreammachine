'use server';

import { getErrorMessage } from '@/lib/neon/utils/errors';
import * as socialService from '@/lib/neon/services/socialService';
import * as storyService from '@/lib/neon/services/storyService';
import * as profileService from '@/lib/neon/services/profileService';
import { execute } from '@/lib/neon/query-builder';
import { requireUserId } from '@/lib/neon/auth/server';
import { revalidatePath } from 'next/cache';
import type { Profile } from '@/lib/neon/types';
import { convertProfileToUserProfile, convertStoryToAppStory } from '@/lib/neon/utils/converters';
import type { UserProfile, Story, StoryComment } from '@/types';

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
    return { users: users as Array<Profile & { liked_at: string }>, error: null };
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
    const comments: StoryComment[] = rawComments.map((comment: any): StoryComment => ({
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
    const rawComment = await socialService.updateCommentForStory(commentId, content.trim());
    if (!rawComment) {
      return { comment: null, error: 'Failed to update comment' };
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
    return { followers: followers as Array<Profile & { followed_at: string }>, error: null };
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
    return { following: following as Array<Profile & { followed_at: string }>, error: null };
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

// ============================================================================
// Feed Actions
// ============================================================================

/**
 * Get feed stories (general feed)
 */
export async function getFeedStoriesAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ stories: Story[]; error: string | null }> {
  try {
    const stories = await storyService.getPublicStories({ limit, offset });
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

/**
 * Get trending stories
 */
export async function getTrendingStoriesAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ stories: Story[]; error: string | null }> {
  try {
    // Use discover slides with trending sort, then convert to stories
    const { getDiscoverSlides } = await import('@/lib/neon/queries/discover');
    const slides = await getDiscoverSlides({ 
      limit, 
      offset, 
      sortBy: 'trending' 
    });
    
    // Group slides by story_id and convert to Story format
    const storyMap = new Map<string, any>();
    for (const slide of slides) {
      if (!storyMap.has(slide.story_id)) {
        storyMap.set(slide.story_id, {
          id: slide.story_id,
          title: slide.story_title,
          pages: [],
          isPublic: true,
          viewCount: 0,
          likeCount: slide.like_count || 0,
          commentCount: slide.comment_count || 0,
          bookmarkCount: 0,
          userId: slide.creator_id,
          creator: {
            id: slide.creator_id,
            username: undefined,
            fullName: slide.creator_name,
            avatarUrl: slide.creator_avatar,
          },
        });
      }
    }
    
    const stories = Array.from(storyMap.values());
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

/**
 * Get following feed (stories from users you follow)
 */
export async function getFollowingFeedAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ stories: Story[]; error: string | null }> {
  try {
    const userId = await requireUserId().catch(() => null);
    if (!userId) {
      return { stories: [], error: 'Not authenticated' };
    }

    // Get users that current user follows
    const following = await socialService.getFollowingForUser(userId, 100);
    const followingIds = following.map((f: any) => f.id || f.following_id);
    
    if (followingIds.length === 0) {
      return { stories: [], error: null };
    }

    // Get stories from followed users
    const { execute } = await import('@/lib/neon/query-builder');
    const stories = await execute(
      `
      SELECT s.*
      FROM stories s
      WHERE s.user_id = ANY($1) AND s.is_public = true
      ORDER BY s.created_at DESC
      LIMIT $2 OFFSET $3
      `,
      [followingIds, limit, offset]
    );

    const convertedStories = stories.map((s: any) => convertStoryToAppStory(s as any));
    return { stories: convertedStories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

/**
 * Get feed with images (mixed feed)
 */
export async function getFeedWithImagesAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ items: any[]; error: string | null }> {
  try {
    // Get stories and images separately, then mix them
    const [storiesResult, imagesResult] = await Promise.all([
      getFeedStoriesAction(limit, offset),
      getTrendingImagePostsAction(Math.floor(limit / 2), Math.floor(offset / 2)),
    ]);

    const items: any[] = [];
    
    // Add stories
    for (const story of storiesResult.stories) {
      items.push({ ...story, type: 'story' });
    }
    
    // Add images
    for (const image of imagesResult.images || []) {
      items.push({ ...image, type: 'image' });
    }
    
    // Sort by creation date
    items.sort((a, b) => {
      const aDate = new Date(a.createdAt || a.created_at || 0).getTime();
      const bDate = new Date(b.createdAt || b.created_at || 0).getTime();
      return bDate - aDate;
    });

    return { items, error: storiesResult.error || imagesResult.error };
  } catch (error: unknown) {
    return { items: [], error: getErrorMessage(error) };
  }
}

/**
 * Get trending image posts
 */
export async function getTrendingImagePostsAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ images: any[]; error: string | null }> {
  try {
    const { execute } = await import('@/lib/neon/query-builder');
    const images = await execute(
      `
      SELECT 
        ig.id,
        ig.story_id,
        ig.page_index,
        ig.image_url,
        ig.image_prompt,
        ig.format,
        ig.created_at,
        p.id as creator_id,
        p.username as creator_username,
        p.full_name as creator_name,
        p.avatar_url as creator_avatar,
        s.like_count,
        s.comment_count,
        s.bookmark_count
      FROM image_generations ig
      JOIN profiles p ON p.id = ig.user_id
      LEFT JOIN stories s ON s.id = ig.story_id
      ORDER BY ig.created_at DESC
      LIMIT $1 OFFSET $2
      `,
      [limit, offset]
    );

    const formattedImages = images.map((img: any) => ({
      id: img.id,
      storyId: img.story_id,
      pageIndex: img.page_index,
      imageUrl: img.image_url,
      imagePrompt: img.image_prompt,
      format: img.format,
      createdAt: img.created_at,
      creator: {
        id: img.creator_id,
        username: img.creator_username,
        fullName: img.creator_name,
        avatarUrl: img.creator_avatar,
      },
      likeCount: img.like_count || 0,
      commentCount: img.comment_count || 0,
      bookmarkCount: img.bookmark_count || 0,
    }));

    return { images: formattedImages, error: null };
  } catch (error: unknown) {
    return { images: [], error: getErrorMessage(error) };
  }
}

/**
 * Get following image posts
 */
export async function getFollowingImagePostsAction(
  limit: number = 20,
  offset: number = 0
): Promise<{ images: any[]; error: string | null }> {
  try {
    const userId = await requireUserId().catch(() => null);
    if (!userId) {
      return { images: [], error: 'Not authenticated' };
    }

    // Get users that current user follows
    const following = await socialService.getFollowingForUser(userId, 100);
    const followingIds = following.map((f: any) => f.id || f.following_id);
    
    if (followingIds.length === 0) {
      return { images: [], error: null };
    }

    const { execute } = await import('@/lib/neon/query-builder');
    const images = await execute(
      `
      SELECT 
        ig.id,
        ig.story_id,
        ig.page_index,
        ig.image_url,
        ig.image_prompt,
        ig.format,
        ig.created_at,
        p.id as creator_id,
        p.username as creator_username,
        p.full_name as creator_name,
        p.avatar_url as creator_avatar,
        s.like_count,
        s.comment_count,
        s.bookmark_count
      FROM image_generations ig
      JOIN profiles p ON p.id = ig.user_id
      LEFT JOIN stories s ON s.id = ig.story_id
      WHERE ig.user_id = ANY($1)
      ORDER BY ig.created_at DESC
      LIMIT $2 OFFSET $3
      `,
      [followingIds, limit, offset]
    );

    const formattedImages = images.map((img: any) => ({
      id: img.id,
      storyId: img.story_id,
      pageIndex: img.page_index,
      imageUrl: img.image_url,
      imagePrompt: img.image_prompt,
      format: img.format,
      createdAt: img.created_at,
      creator: {
        id: img.creator_id,
        username: img.creator_username,
        fullName: img.creator_name,
        avatarUrl: img.creator_avatar,
      },
      likeCount: img.like_count || 0,
      commentCount: img.comment_count || 0,
      bookmarkCount: img.bookmark_count || 0,
    }));

    return { images: formattedImages, error: null };
  } catch (error: unknown) {
    return { images: [], error: getErrorMessage(error) };
  }
}

// ============================================================================
// Profile Actions
// ============================================================================

/**
 * Get public profile by user ID
 */
export async function getPublicProfileAction(
  userId: string
): Promise<{ profile: UserProfile | null; error: string | null }> {
  try {
    const profile = await profileService.getProfileByIdServer(userId);
    if (!profile) {
      return { profile: null, error: 'Profile not found' };
    }
    const userProfile = convertProfileToUserProfile(profile);
    return { profile: userProfile, error: null };
  } catch (error: unknown) {
    return { profile: null, error: getErrorMessage(error) };
  }
}

/**
 * Get user's public stories
 */
export async function getUserPublicStoriesAction(
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<{ stories: Story[]; error: string | null }> {
  try {
    const { select } = await import('@/lib/neon/query-builder');
    const stories = await select(
      'stories',
      ['*'],
      { user_id: userId, is_public: true },
      {
        limit,
        offset,
        orderBy: 'created_at',
        orderDirection: 'desc',
      }
    );
    const convertedStories = stories.map((s: any) => convertStoryToAppStory(s));
    return { stories: convertedStories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

/**
 * Get user's image posts
 */
export async function getUserImagePostsAction(
  userId: string,
  limit: number = 20,
  offset: number = 0
): Promise<{ images: any[]; error: string | null }> {
  try {
    const { execute } = await import('@/lib/neon/query-builder');
    const images = await execute(
      `
      SELECT 
        ig.id,
        ig.story_id,
        ig.page_index,
        ig.image_url,
        ig.image_prompt,
        ig.format,
        ig.created_at,
        s.title as story_title
      FROM image_generations ig
      LEFT JOIN stories s ON s.id = ig.story_id
      WHERE ig.user_id = $1
      ORDER BY ig.created_at DESC
      LIMIT $2 OFFSET $3
      `,
      [userId, limit, offset]
    );

    const formattedImages = images.map((img: any) => ({
      id: img.id,
      storyId: img.story_id,
      pageIndex: img.page_index,
      imageUrl: img.image_url,
      imagePrompt: img.image_prompt,
      format: img.format,
      createdAt: img.created_at,
      storyTitle: img.story_title,
    }));

    return { images: formattedImages, error: null };
  } catch (error: unknown) {
    return { images: [], error: getErrorMessage(error) };
  }
}
