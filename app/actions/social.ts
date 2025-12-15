'use server';

import { getErrorMessage } from '@/lib/neon/utils/errors';
import * as storyService from '@/lib/neon/services/storyService';
import * as profileService from '@/lib/neon/services/profileService';
import { execute } from '@/lib/neon/query-builder';
import { convertProfileToUserProfile, convertStoryToAppStory } from '@/lib/neon/utils/converters';
import type { UserProfile, Story } from '@/types';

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
