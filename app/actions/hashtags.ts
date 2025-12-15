'use server';

import { requireUserId } from '@/lib/neon/auth/session';
import { getErrorMessage } from '@/lib/neon/utils/errors';
import { extractAndValidateHashtags } from '@/utils/hashtagUtils';
import * as hashtagQueries from '@/lib/neon/queries/hashtags';
import { getStoryById } from '@/lib/neon/queries/stories';

/**
 * Add hashtags to a story
 * 
 * @param storyId - Story ID
 * @param description - Story description that may contain hashtags
 * @returns Success status and error if any
 */
export async function addHashtagsToStoryAction(
  storyId: string,
  description: string
): Promise<{ success: boolean; error: string | null }> {
  try {
    const userId = await requireUserId();

    // Verify user owns the story
    const story = await getStoryById(storyId);
    if (!story) {
      return { success: false, error: 'Story not found' };
    }

    if (story.user_id !== userId) {
      return { success: false, error: 'Unauthorized' };
    }

    // Extract and validate hashtags
    const hashtags = extractAndValidateHashtags(description);

    if (hashtags.length === 0) {
      return { success: true, error: null };
    }

    // Add each hashtag
    for (const hashtag of hashtags) {
      try {
        await hashtagQueries.addHashtagToStory(storyId, hashtag);
      } catch (error) {
        console.error(`Error adding hashtag ${hashtag}:`, error);
        // Continue with other hashtags
      }
    }

    return { success: true, error: null };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

/**
 * Get hashtags for a story
 * 
 * @param storyId - Story ID
 * @returns Array of hashtag names
 */
export async function getStoryHashtagsAction(
  storyId: string
): Promise<{ hashtags: string[]; error: string | null }> {
  try {
    const hashtags = await hashtagQueries.getStoryHashtags(storyId);
    return { hashtags, error: null };
  } catch (error: unknown) {
    return { hashtags: [], error: getErrorMessage(error) };
  }
}

/**
 * Search hashtags
 * 
 * @param query - Search query
 * @param limit - Maximum number of results
 * @returns Array of matching hashtags
 */
export async function searchHashtagsAction(
  query: string,
  limit: number = 20
): Promise<{ hashtags: Array<{ name: string; usageCount: number }>; error: string | null }> {
  try {
    const result = await hashtagQueries.searchHashtags(query, limit);
    const hashtags = result.map((tag) => ({
      name: tag.name,
      usageCount: tag.usage_count,
    }));
    return { hashtags, error: null };
  } catch (error: unknown) {
    return { hashtags: [], error: getErrorMessage(error) };
  }
}

/**
 * Get trending hashtags
 * 
 * @param limit - Maximum number of results
 * @returns Array of trending hashtags
 */
export async function getTrendingHashtagsAction(
  limit: number = 20
): Promise<{ hashtags: Array<{ name: string; usageCount: number }>; error: string | null }> {
  try {
    const result = await hashtagQueries.getTrendingHashtags(limit);
    const hashtags = result.map((tag) => ({
      name: tag.name,
      usageCount: tag.usage_count,
    }));
    return { hashtags, error: null };
  } catch (error: unknown) {
    return { hashtags: [], error: getErrorMessage(error) };
  }
}

/**
 * Get stories by hashtag
 * 
 * @param hashtagName - Hashtag name (without #)
 * @param limit - Maximum number of stories
 * @param offset - Number of stories to skip
 * @returns Array of stories with the hashtag
 */
export async function getStoriesByHashtagAction(
  hashtagName: string,
  limit: number = 20,
  offset: number = 0
): Promise<{ stories: any[]; error: string | null }> {
  try {
    const feedStories = await hashtagQueries.getStoriesByHashtag(hashtagName, { limit, offset });
    
    // Convert to Story format (videos don't have pages)
    const stories = feedStories.map((feedStory) => {
        return {
          id: feedStory.id,
          title: feedStory.title,
          pages: [], // Videos don't have pages
          styleId: feedStory.style_id,
          audioId: feedStory.audio_id,
          isPublic: feedStory.is_public,
          viewCount: feedStory.view_count,
          likeCount: feedStory.like_count,
          commentCount: feedStory.comment_count,
          bookmarkCount: feedStory.bookmark_count,
          videoUrl: feedStory.video_url,
          videoThumbnailUrl: feedStory.video_thumbnail_url,
          videoDescription: feedStory.video_description,
          hasVideo: feedStory.has_video,
          videoDuration: feedStory.video_duration,
          videoViews: feedStory.video_views,
          userId: feedStory.user_id,
          creator: {
            id: feedStory.creator_id,
            username: feedStory.creator_username,
            fullName: feedStory.creator_name,
            avatarUrl: feedStory.creator_avatar,
          },
        };
    });

    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

/**
 * Get hashtag info
 * 
 * @param hashtagName - Hashtag name (without #)
 * @returns Hashtag info
 */
export async function getHashtagInfoAction(
  hashtagName: string
): Promise<{ hashtag: { name: string; usageCount: number } | null; error: string | null }> {
  try {
    const hashtag = await hashtagQueries.getHashtagInfo(hashtagName);
    return { hashtag, error: null };
  } catch (error: unknown) {
    return { hashtag: null, error: getErrorMessage(error) };
  }
}
