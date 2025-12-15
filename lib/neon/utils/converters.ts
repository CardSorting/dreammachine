/**
 * Data converters for Neon
 * Converts between database format and application format
 */

import type { Profile, Story } from '../types';
import type { UserProfile, Story as AppStory } from '@/types';

/**
 * Convert database profile to application UserProfile
 */
export function convertProfileToUserProfile(profile: Profile): UserProfile {
  return {
    id: profile.id,
    email: profile.email,
    username: profile.username ?? undefined,
    fullName: profile.full_name ?? undefined,
    bio: profile.bio ?? undefined,
    avatarUrl: profile.avatar_url ?? undefined,
    followerCount: profile.follower_count,
    followingCount: profile.following_count,
    storyCount: profile.story_count,
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  };
}

/**
 * Convert database story to application Story
 */
export function convertStoryToAppStory(story: Story): AppStory {
  return {
    id: story.id,
    title: story.title,
    userId: story.user_id,
    audioId: story.audio_id || undefined,
    styleId: story.style_id || undefined,
    isPublic: story.is_public,
    viewCount: story.view_count,
    likeCount: story.like_count,
    commentCount: story.comment_count,
    bookmarkCount: story.bookmark_count,
    hasVideo: story.has_video,
    videoUrl: story.video_url || undefined,
    videoThumbnailUrl: story.video_thumbnail_url || undefined,
    videoDescription: story.video_description || undefined,
    videoDuration: story.video_duration || undefined,
    videoViews: story.video_views,
    createdAt: story.created_at,
    updatedAt: story.updated_at,
    pages: [], // Videos don't have pages
  };
}

/**
 * Convert application Story to database insert format
 */
export function convertStoryToInsert(story: {
  title: string;
  styleId?: string;
  audioId?: string;
}): {
  title: string;
  style_id?: string | null;
  audio_id?: string | null;
  is_public: boolean;
} {
  return {
    title: story.title,
    style_id: story.styleId || null,
    audio_id: story.audioId || null,
    is_public: true, // Auto-publish stories
  };
}
