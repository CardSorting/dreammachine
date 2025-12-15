/**
 * Data Converters
 * 
 * Converts between database schema (snake_case) and application schema (camelCase)
 */

import type { Profile } from '../types';
import type { UserProfile, Story } from '@/types';

/**
 * Convert database profile to application profile
 */
export function convertProfileToUserProfile(profile: Profile): UserProfile {
  return {
    id: profile.id,
    userId: profile.user_id,
    fullName: profile.full_name,
    username: profile.username,
    bio: profile.bio,
    avatarUrl: profile.avatar_url,
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  };
}

/**
 * Convert database story to application story
 */
export function convertStoryToAppStory(story: Story): Story {
  return {
    id: story.id,
    userId: story.user_id,
    title: story.title,
    description: story.description,
    audioUrl: story.audio_url,
    videoUrl: story.video_url,
    thumbnailUrl: story.thumbnail_url,
    style: story.style,
    isPublic: story.is_public,
    createdAt: story.created_at,
    updatedAt: story.updated_at,
  };
}

