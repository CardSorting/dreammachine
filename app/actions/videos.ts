'use server';

import { requireServerUserId } from '@/lib/supabase/auth/server';
import { getErrorMessage } from '@/lib/supabase/errors';
import * as storyService from '@/lib/supabase/server/services/storyService';
import { uploadVideo, uploadVideoThumbnail } from '@/services/storage/videoStorage';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getVideoRateLimiterService } from '@/lib/redis/services';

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
    const userId = await requireServerUserId();

    // Check rate limit before processing
    const rateLimiter = getVideoRateLimiterService();
    const rateLimitResult = await rateLimiter.checkVideoLimit(userId);
    
    if (!rateLimitResult.allowed) {
      const exceededLimits: string[] = [];
      if (rateLimitResult.hourlyCount >= rateLimitResult.hourlyLimit) {
        const resetTime = rateLimitResult.nextResetHour 
          ? new Date(rateLimitResult.nextResetHour).toLocaleTimeString()
          : 'soon';
        exceededLimits.push(`${rateLimitResult.hourlyLimit} per hour (resets at ${resetTime})`);
      }
      if (rateLimitResult.dailyCount >= rateLimitResult.dailyLimit) {
        const resetTime = rateLimitResult.nextResetDay
          ? new Date(rateLimitResult.nextResetDay).toLocaleDateString()
          : 'tomorrow';
        exceededLimits.push(`${rateLimitResult.dailyLimit} per day (resets ${resetTime})`);
      }
      
      return {
        success: false,
        error: `Rate limit exceeded. You've reached your limit of ${exceededLimits.join(' and ')}. Please try again later.`,
      };
    }

    const videoFile = formData.get('video') as File;
    const thumbnailFile = formData.get('thumbnail') as File | null;
    const videoDescription = formData.get('description') as string | null;
    const videoDuration = formData.get('duration') ? parseFloat(formData.get('duration') as string) : undefined;

    if (!videoFile) {
      return { success: false, error: 'Video file is required' };
    }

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
      videoDescription: videoDescription || undefined,
      hasVideo: true,
      videoDuration,
    });

    // Increment completed video counter
    await rateLimiter.incrementCompletedVideo(userId);

    revalidatePath('/feed');
    revalidatePath('/feed');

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
    const supabase = await createClient();

    // Use the database function to increment views
    const { error } = await supabase.rpc('increment_video_views', {
      story_id_param: storyId,
    });

    if (error) {
      return { success: false, error: getErrorMessage(error) };
    }

    return { success: true, error: null };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

/**
 * Upload video directly (without story)
 * Creates a video record in the database
 * 
 * @param formData - FormData containing video, thumbnail (optional), description (optional), and duration
 * @returns Success status, video ID, and error if any
 */
export async function uploadVideoAction(
  formData: FormData
): Promise<{ success: boolean; videoId: string | null; error: string | null }> {
  try {
    const userId = await requireServerUserId();
    
    // Check rate limit before processing
    const rateLimiter = getVideoRateLimiterService();
    const rateLimitResult = await rateLimiter.checkVideoLimit(userId);
    
    if (!rateLimitResult.allowed) {
      const exceededLimits: string[] = [];
      if (rateLimitResult.hourlyCount >= rateLimitResult.hourlyLimit) {
        const resetTime = rateLimitResult.nextResetHour 
          ? new Date(rateLimitResult.nextResetHour).toLocaleTimeString()
          : 'soon';
        exceededLimits.push(`${rateLimitResult.hourlyLimit} per hour (resets at ${resetTime})`);
      }
      if (rateLimitResult.dailyCount >= rateLimitResult.dailyLimit) {
        const resetTime = rateLimitResult.nextResetDay
          ? new Date(rateLimitResult.nextResetDay).toLocaleDateString()
          : 'tomorrow';
        exceededLimits.push(`${rateLimitResult.dailyLimit} per day (resets ${resetTime})`);
      }
      
      return {
        success: false,
        videoId: null,
        error: `Rate limit exceeded. You've reached your limit of ${exceededLimits.join(' and ')}. Please try again later.`,
      };
    }
    
    const supabase = await createClient();

    const videoFile = formData.get('video') as File;
    const thumbnailFile = formData.get('thumbnail') as File | null;
    const videoDescription = formData.get('description') as string | null;
    const videoDuration = formData.get('duration') ? parseFloat(formData.get('duration') as string) : undefined;

    if (!videoFile) {
      return { success: false, videoId: null, error: 'Video file is required' };
    }

    // Generate video ID using crypto.randomUUID (built-in)
    const videoId = crypto.randomUUID();

    // Upload video to storage
    const videoUrl = await uploadVideo(videoFile, videoId, userId);

    // Upload thumbnail if provided
    let thumbnailUrl: string | undefined;
    if (thumbnailFile) {
      thumbnailUrl = await uploadVideoThumbnail(thumbnailFile, videoId, userId);
    }

    // Create a minimal story record for the video (temporary until we create videos table)
    // This allows the video to be displayed in feed
    // Videos don't have pages - the stories table doesn't have a pages column
    const { data: storyData, error: storyError } = await supabase
      .from('stories')
      .insert({
        id: videoId,
        user_id: userId,
        title: videoDescription || 'Untitled Video',
        is_public: true,
        has_video: true,
        video_url: videoUrl,
        video_thumbnail_url: thumbnailUrl,
        video_description: videoDescription || undefined,
        video_duration: videoDuration,
      })
      .select()
      .single();

    if (storyError) {
      return { success: false, videoId: null, error: getErrorMessage(storyError) };
    }

    // Increment completed video counter
    await rateLimiter.incrementCompletedVideo(userId);

    revalidatePath('/feed');
    revalidatePath('/feed');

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
    const userId = await requireServerUserId();
    const supabase = await createClient();

    // Get stories with videos
    const { data: stories, error: storiesError } = await supabase
      .from('stories')
      .select('*')
      .eq('user_id', userId)
      .eq('has_video', true)
      .order('created_at', { ascending: false });

    if (storiesError) {
      return { videos: [], error: getErrorMessage(storiesError) };
    }

    // Convert to video format
    const videos = (stories || []).map((story: any) => ({
      id: story.id,
      title: story.title,
      videoUrl: story.video_url,
      videoThumbnailUrl: story.video_thumbnail_url,
      videoDescription: story.video_description,
      videoDuration: story.video_duration,
      videoViews: story.video_views,
      createdAt: story.created_at,
      updatedAt: story.updated_at,
      isPublic: story.is_public,
      likeCount: story.like_count,
      commentCount: story.comment_count,
      bookmarkCount: story.bookmark_count,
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
    const supabase = await createClient();

    // Build query with creator profile join
    let query = supabase
      .from('stories')
      .select(`
        *,
        profiles!stories_user_id_fkey (
          id,
          username,
          full_name,
          avatar_url,
          follower_count
        )
      `)
      .eq('id', videoId)
      .eq('has_video', true)
      .single();

    // RLS policies handle access control
    // If allowPublic is false, we still need auth for RLS
    if (!allowPublic) {
      await requireServerUserId();
    }

    const { data: story, error: storyError } = await query;

    if (storyError) {
      if (storyError.code === 'PGRST116') {
        return { video: null, error: null }; // Not found
      }
      return { video: null, error: getErrorMessage(storyError) };
    }

    if (!story) {
      return { video: null, error: null };
    }

    // Convert to Video type with creator info
    const video = {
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
        fullName: story.profiles.full_name || undefined,
        avatarUrl: story.profiles.avatar_url || undefined,
        followerCount: story.profiles.follower_count || 0,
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
    const supabase = await createClient();

    const {
      userId,
      isPublic,
      sortBy = 'newest',
      limit = 20,
      offset = 0,
      search,
    } = options;

    // Build query with creator profile join
    let query = supabase
      .from('stories')
      .select(`
        *,
        profiles!stories_user_id_fkey (
          id,
          username,
          full_name,
          avatar_url,
          follower_count
        )
      `)
      .eq('has_video', true);

    // Apply filters
    if (userId) {
      query = query.eq('user_id', userId);
    }

    if (isPublic !== undefined) {
      query = query.eq('is_public', isPublic);
    }

    // Apply search
    if (search) {
      query = query.or(`title.ilike.%${search}%,video_description.ilike.%${search}%`);
    }

    // Apply sorting
    let orderBy = 'created_at';
    let ascending = false;
    switch (sortBy) {
      case 'oldest':
        orderBy = 'created_at';
        ascending = true;
        break;
      case 'views':
        orderBy = 'video_views';
        ascending = false;
        break;
      case 'likes':
        orderBy = 'like_count';
        ascending = false;
        break;
      case 'newest':
      default:
        orderBy = 'created_at';
        ascending = false;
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
        fullName: story.profiles.full_name || undefined,
        avatarUrl: story.profiles.avatar_url || undefined,
        followerCount: story.profiles.follower_count || 0,
      } : undefined,
    }));

    return { videos, error: null };
  } catch (error: unknown) {
    return { videos: [], error: getErrorMessage(error) };
  }
}
