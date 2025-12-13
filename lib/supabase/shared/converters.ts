/**
 * Shared type conversion utilities
 * 
 * These functions convert database row types to application types.
 * Used by both client and server code to ensure consistency.
 */

import type { Database } from '../types';
import type { Story, StoryPage, UserProfile } from '@/types';
import type { StoryPageInsert } from './types';

type StoryRow = Database['public']['Tables']['stories']['Row'];
// StoryPageRow type removed - story_pages table was dropped (videos don't have pages)
// Using a minimal type for compatibility
type StoryPageRow = {
  page_number: number;
  slide_title: string | null;
  narration: string;
  image_prompt: string;
  image_data: string | null;
  start_time: number | null;
};
type ProfileRow = Database['public']['Tables']['profiles']['Row'];

/**
 * Convert a database story page row to application StoryPage type
 * 
 * @param page - Database story page row
 * @returns Application StoryPage type
 */
export function convertStoryPageRowToStoryPage(page: StoryPageRow): StoryPage {
  return {
    pageNumber: page.page_number,
    slideTitle: page.slide_title || undefined,
    narration: page.narration,
    imagePrompt: page.image_prompt,
    imageData: page.image_data || undefined,
    startTime: page.start_time || undefined,
  };
}

/**
 * Convert database story row and pages to application Story type
 * 
 * @param story - Database story row (may include creator info from join)
 * @param pages - Array of database story page rows
 * @returns Application Story type
 */
export function convertStoryRowToStory(
  story: StoryRow & { creator_name?: string | null; creator_avatar?: string | null },
  pages: StoryPageRow[]
): Story {
  const storyPages: StoryPage[] = pages.map(convertStoryPageRowToStoryPage);

  return {
    id: story.id,
    title: story.title,
    pages: storyPages,
    styleId: story.style_id || undefined,
    audioId: story.audio_id || undefined,
    isPublic: story.is_public || undefined,
    viewCount: story.view_count || undefined,
    likeCount: story.like_count || undefined,
    commentCount: story.comment_count || undefined,
    bookmarkCount: story.bookmark_count || undefined,
    creatorName: story.creator_name || undefined,
    creatorAvatar: story.creator_avatar || undefined,
    userId: story.user_id || undefined,
    // Video fields
    videoUrl: (story as any).video_url || undefined,
    videoThumbnailUrl: (story as any).video_thumbnail_url || undefined,
    videoDescription: (story as any).video_description || undefined,
    hasVideo: (story as any).has_video || undefined,
    videoDuration: (story as any).video_duration || undefined,
    videoViews: (story as any).video_views || undefined,
  };
}

/**
 * Convert application StoryPage to database insert format
 * 
 * @param page - Application StoryPage type
 * @param pageNumber - Page number (if not in page object)
 * @returns Database insert format
 */
export function convertStoryPageToInsert(
  page: Omit<StoryPage, 'pageNumber'> | StoryPage,
  pageNumber?: number
): Omit<StoryPageInsert, 'story_id' | 'created_at'> {
  const num = 'pageNumber' in page ? page.pageNumber : (pageNumber ?? 1);
  
  return {
    page_number: num,
    slide_title: page.slideTitle || null,
    narration: page.narration,
    image_prompt: page.imagePrompt,
    image_data: page.imageData || null,
    start_time: page.startTime || null,
  };
}

/**
 * Convert application Story to database insert format (without pages)
 * 
 * @param story - Application Story type
 * @returns Database insert format (without user_id, created_at, updated_at)
 */
export function convertStoryToInsert(
  story: Omit<Story, 'id' | 'pages'>
): Omit<Database['public']['Tables']['stories']['Insert'], 'user_id' | 'created_at' | 'updated_at'> {
  return {
    title: story.title,
    style_id: story.styleId || null,
    audio_id: story.audioId || null,
    is_public: story.isPublic || false,
  };
}

/**
 * Convert database profile row to application UserProfile type
 * 
 * @param profile - Database profile row
 * @returns Application UserProfile type
 */
export function convertProfileRowToUserProfile(profile: ProfileRow): UserProfile {
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name || undefined,
    username: profile.username || undefined,
    avatarUrl: profile.avatar_url || undefined,
    bio: profile.bio || undefined,
    followerCount: profile.follower_count || undefined,
    followingCount: profile.following_count || undefined,
    storyCount: profile.story_count || undefined,
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  };
}

/**
 * Convert a single story row to application Story type
 * 
 * This is a simplified converter for videos that don't have pages.
 * Use this when you have a story row without page data.
 * 
 * @param row - Database story row (may include creator info from join)
 * @returns Application Story type
 */
export function storyRowToStory(
  row: StoryRow & { creator_name?: string | null; creator_avatar?: string | null }
): Story {
  return {
    id: row.id,
    title: row.title,
    pages: [], // Videos don't have pages
    styleId: row.style_id || undefined,
    audioId: row.audio_id || undefined,
    isPublic: row.is_public || undefined,
    viewCount: row.view_count || undefined,
    likeCount: row.like_count || undefined,
    commentCount: row.comment_count || undefined,
    bookmarkCount: row.bookmark_count || undefined,
    creatorName: row.creator_name || undefined,
    creatorAvatar: row.creator_avatar || undefined,
    userId: row.user_id || undefined,
    videoUrl: row.video_url || undefined,
    videoThumbnailUrl: row.video_thumbnail_url || undefined,
    videoDescription: row.video_description || undefined,
    hasVideo: row.has_video || undefined,
    videoDuration: row.video_duration || undefined,
    videoViews: row.video_views || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

