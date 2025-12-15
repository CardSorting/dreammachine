'use server';

/**
 * Video Management Server Actions
 * 
 * Centralized video management following DRY principles.
 * Uses extracted helpers for rate limiting and form parsing.
 * 
 * @module app/actions/videos
 */

import { requireUserId } from '@/lib/neon/auth/session';
import { getErrorMessage } from '@/lib/neon/utils/errors';
import * as storyService from '@/lib/neon/services/storyService';
import { uploadVideo, uploadVideoThumbnail } from '@/services/storage/videoStorage';
import { revalidatePath } from 'next/cache';
import {
  checkVideoRateLimit,
  incrementVideoCounter,
  parseVideoFormData,
} from './helpers/rateLimitHelper';

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Revalidate video-related paths
 */
function revalidateVideoPaths(): void {
  revalidatePath('/feed');
  revalidatePath('/profile');
}

// ============================================================================
// Video Upload Actions
// ============================================================================

/**
 * Upload video and update story record.
 * Metadata (thumbnail, duration) is prepared client-side and included in FormData.
 * 
 * @param storyId - Story ID
 * @param formData - FormData containing video, thumbnail (optional), description (optional), and duration
 * @returns Success status and error if any
 */
export async function uploadStoryVideoAction(
  storyId: string,
  formData: FormData
): Promise<{ success: boolean; error: string | null }> {
  try {
    const userId = await requireUserId();

    // Check rate limit
    const rateLimitCheck = await checkVideoRateLimit(userId);
    if (!rateLimitCheck.allowed) {
      return { success: false, error: rateLimitCheck.error! };
    }

    // Parse form data
    const parseResult = parseVideoFormData(formData);
    if (!parseResult.success) {
      return { success: false, error: parseResult.error! };
    }

    const { videoFile, thumbnailFile, description, duration } = parseResult.data!;

    // Upload video
    const videoUrl = await uploadVideo(videoFile, storyId, userId);

    // Upload thumbnail if provided
    let thumbnailUrl: string | undefined;
    if (thumbnailFile) {
      thumbnailUrl = await uploadVideoThumbnail(thumbnailFile, storyId, userId);
    }

    // Update story with video information
    await storyService.updateStoryVideo(storyId, {
      videoUrl,
      videoThumbnailUrl: thumbnailUrl,
      videoDescription: description || undefined,
      hasVideo: true,
      videoDuration: duration,
    });

    // Increment completed video counter
    await incrementVideoCounter(userId);

    revalidateVideoPaths();

    return { success: true, error: null };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

/**
 * Increment video view count
 * 
 * @param storyId - Story ID
 * @returns Success status and error if any
 */
export async function incrementVideoViewsAction(
  storyId: string
): Promise<{ success: boolean; error: string | null }> {
  try {
    await storyService.incrementVideoViews(storyId);
    return { success: true, error: null };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

/**
 * Upload video directly (without existing story/draft)
 * Creates a new public video record in the database
 * 
 * @param formData - FormData containing video, thumbnail (optional), description (optional), and duration
 * @returns Success status, video ID, and error if any
 */
export async function uploadVideoAction(
  formData: FormData
): Promise<{ success: boolean; videoId: string | null; error: string | null }> {
  try {
    const userId = await requireUserId();

    // Check rate limit
    const rateLimitCheck = await checkVideoRateLimit(userId);
    if (!rateLimitCheck.allowed) {
      return { success: false, videoId: null, error: rateLimitCheck.error! };
    }

    // Parse form data
    const parseResult = parseVideoFormData(formData);
    if (!parseResult.success) {
      return { success: false, videoId: null, error: parseResult.error! };
    }

    const { videoFile, thumbnailFile, description, duration } = parseResult.data!;

    // Generate video ID
    const videoId = crypto.randomUUID();

    // Upload video to storage
    const videoUrl = await uploadVideo(videoFile, videoId, userId);

    // Upload thumbnail if provided
    let thumbnailUrl: string | undefined;
    if (thumbnailFile) {
      thumbnailUrl = await uploadVideoThumbnail(thumbnailFile, videoId, userId);
    }

    // Create public video record
    const storyId = await storyService.createStoryServer({
      title: description || 'Untitled Video',
      styleId: undefined,
      audioId: undefined,
      pages: [],
    });

    // Update with video information
    await storyService.updateStoryVideo(storyId, {
      videoUrl,
      videoThumbnailUrl: thumbnailUrl,
      videoDescription: description || undefined,
      hasVideo: true,
      videoDuration: duration,
    });

    // Make it public
    await storyService.toggleStoryVisibility(storyId, true);

      // Check for RLS policy violations
      if (storyError.code === '42501' || storyError.message?.includes('permission denied') || storyError.message?.includes('row-level security')) {
        console.error('[uploadVideoAction] RLS POLICY VIOLATION DETECTED');
        console.error('[uploadVideoAction] This means auth.uid() does not match user_id in the insert');
        
        // Try to get session to debug
        const { data: { session } } = await supabase.auth.getSession();
        console.error('[uploadVideoAction] Current session:', {
          exists: !!session,
          userId: session?.user?.id,
          expiresAt: session?.expires_at,
        });
      }

      return { success: false, videoId: null, error: getErrorMessage(storyError) };
    }

    if (!insertedStory) {
      console.error('[uploadVideoAction] No data returned from insert');
      return { success: false, videoId: null, error: 'Failed to create story record' };
    }

    console.log('[uploadVideoAction] Story created successfully:', insertedStory.id);

    // Increment completed video counter
    await incrementVideoCounter(userId);

    revalidateVideoPaths();

    return { success: true, videoId, error: null };
  } catch (error: unknown) {
    return { success: false, videoId: null, error: getErrorMessage(error) };
  }
}

/**
 * Get all videos for the authenticated user
 * Videos are stories with has_video = true
 */
export async function getUserVideosAction(): Promise<{ videos: any[]; error: string | null }> {
  try {
    const userId = await requireUserId();
    // Get stories with videos
    const stories = await storyService.getStoriesServer({
      limit: 100, // Adjust as needed
    });

    // Filter for videos and convert to video format
    const videos = stories
      .filter((story) => story.hasVideo)
      .map((story) => ({
      id: story.id,
      title: story.title,
      videoUrl: story.videoUrl,
      videoThumbnailUrl: story.videoThumbnailUrl,
      videoDescription: story.videoDescription,
      videoDuration: story.videoDuration,
      videoViews: story.videoViews || 0,
      createdAt: story.createdAt,
      updatedAt: story.updatedAt,
      isPublic: story.isPublic,
      likeCount: story.likeCount || 0,
      commentCount: story.commentCount || 0,
      bookmarkCount: story.bookmarkCount || 0,
    }));

    return { videos, error: null };
  } catch (error: unknown) {
    return { videos: [], error: getErrorMessage(error) };
  }
}

/**
 * Video query options for filtering and sorting
 */
export interface VideoQueryOptions {
  userId?: string; // Filter by creator
  isPublic?: boolean; // Filter by visibility
  sortBy?: 'newest' | 'oldest' | 'views' | 'likes';
  limit?: number;
  offset?: number;
  search?: string; // Search in title/description
}

/**
 * Get a single video by ID with creator information
 * 
 * @param videoId - Video ID (story ID with has_video = true)
 * @param allowPublic - If true, allows fetching public videos without auth
 * @returns Video with creator info, or null if not found
 */
export async function getVideoByIdAction(
  videoId: string,
  allowPublic: boolean = false
): Promise<{ video: any | null; error: string | null }> {
  try {
    // Get story with video
    const story = await storyService.getStoryById(videoId, allowPublic);

    if (!story || !story.hasVideo) {
      return { video: null, error: null };
    }

    // Get creator profile
    const { getProfileById } = await import('@/lib/neon/queries/profiles');
    const creator = await getProfileById(story.userId || '');

    // Convert to Video type with creator info
    const video = {
      id: story.id,
      title: story.title,
      videoUrl: story.videoUrl,
      videoThumbnailUrl: story.videoThumbnailUrl,
      videoDescription: story.videoDescription,
      videoDuration: story.videoDuration,
      videoViews: story.videoViews || 0,
      createdAt: story.createdAt,
      updatedAt: story.updatedAt,
      isPublic: story.isPublic,
      userId: story.userId,
      likeCount: story.likeCount || 0,
      commentCount: story.commentCount || 0,
      bookmarkCount: story.bookmarkCount || 0,
      creator: creator ? {
        id: creator.id,
        username: creator.username || undefined,
        fullName: creator.full_name || undefined,
        avatarUrl: creator.avatar_url || undefined,
        followerCount: creator.follower_count || 0,
      } : undefined,
    };

    return { video, error: null };
  } catch (error: unknown) {
    return { video: null, error: getErrorMessage(error) };
  }
}

/**
 * Get videos with filtering, sorting, and pagination
 * 
 * @param options - Query options for filtering and sorting
 * @returns Array of videos with creator info
 */
export async function getVideosAction(
  options: VideoQueryOptions = {}
): Promise<{ videos: any[]; error: string | null }> {
  try {
    const {
      userId,
      isPublic,
      sortBy = 'newest',
      limit = 20,
      offset = 0,
      search,
    } = options;

    // Get stories with videos
    const stories = isPublic !== false
      ? await storyService.getPublicStories({ limit, offset })
      : await storyService.getStoriesServer({ limit, offset });

    // Filter for videos
    let videoStories = stories.filter((s) => s.hasVideo);

    // Apply additional filters
    if (userId) {
      videoStories = videoStories.filter((s) => s.userId === userId);
    }

    if (isPublic !== undefined) {
      videoStories = videoStories.filter((s) => s.isPublic === isPublic);
    }

    // Apply search
    if (search) {
      const searchLower = search.toLowerCase();
      videoStories = videoStories.filter(
        (s) =>
          s.title?.toLowerCase().includes(searchLower) ||
          s.videoDescription?.toLowerCase().includes(searchLower)
      );
    }

    // Apply sorting
    switch (sortBy) {
      case 'oldest':
        videoStories.sort((a, b) =>
          new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
        );
        break;
      case 'views':
        videoStories.sort((a, b) => (b.videoViews || 0) - (a.videoViews || 0));
        break;
      case 'likes':
        videoStories.sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0));
        break;
      case 'newest':
      default:
        videoStories.sort((a, b) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
        break;
    }

    query = query.order(orderBy, { ascending }).range(offset, offset + limit - 1);

    const { data: stories, error: storiesError } = await query;

    if (storiesError) {
      return { videos: [], error: getErrorMessage(storiesError) };
    }

    // Convert to Video format with creator info
    const videos = (stories || []).map((story: any) => ({
      id: story.id,
      title: story.title,
      videoUrl: story.video_url,
      videoThumbnailUrl: story.video_thumbnail_url,
      videoDescription: story.video_description,
      videoDuration: story.video_duration,
      videoViews: story.video_views || 0,
      createdAt: story.created_at,
      updatedAt: story.updated_at,
      isPublic: story.is_public,
      userId: story.user_id,
      likeCount: story.like_count || 0,
      commentCount: story.comment_count || 0,
      bookmarkCount: story.bookmark_count || 0,
      creator: story.profiles ? {
        id: story.profiles.id,
        username: story.profiles.username || undefined,
    // Get creator profiles for videos
    const { getProfileById } = await import('@/lib/neon/queries/profiles');
    const videos = await Promise.all(
      videoStories.map(async (story) => {
        const creator = story.userId ? await getProfileById(story.userId) : null;
        return {
          id: story.id,
          title: story.title,
          videoUrl: story.videoUrl,
          videoThumbnailUrl: story.videoThumbnailUrl,
          videoDescription: story.videoDescription,
          videoDuration: story.videoDuration,
          videoViews: story.videoViews || 0,
          createdAt: story.createdAt,
          updatedAt: story.updatedAt,
          isPublic: story.isPublic,
          userId: story.userId,
          likeCount: story.likeCount || 0,
          commentCount: story.commentCount || 0,
          bookmarkCount: story.bookmarkCount || 0,
          creator: creator ? {
            id: creator.id,
            username: creator.username || undefined,
            fullName: creator.full_name || undefined,
            avatarUrl: creator.avatar_url || undefined,
            followerCount: creator.follower_count || 0,
          } : undefined,
        };
      })
    );

    return { videos, error: null };
  } catch (error: unknown) {
    return { videos: [], error: getErrorMessage(error) };
  }
}
