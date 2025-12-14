'use server';

/**
 * Video Management Server Actions
 * 
 * Centralized video management following DRY principles.
 * Uses extracted helpers for rate limiting and form parsing.
 * 
 * @module app/actions/videos
 */

import { requireServerUserId } from '@/lib/supabase/auth/server';
import { getErrorMessage } from '@/lib/supabase/errors';
import * as storyService from '@/lib/supabase/server/services/storyService';
import { uploadVideo, uploadVideoThumbnail } from '@/services/storage/videoStorage';
import { createClient } from '@/lib/supabase/server';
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
    const userId = await requireServerUserId();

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
    const userId = await requireServerUserId();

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

    const supabase = await createClient();

    // Generate video ID
    const videoId = crypto.randomUUID();

    // Upload video to storage
    const videoUrl = await uploadVideo(videoFile, videoId, userId);

    // Upload thumbnail if provided
    let thumbnailUrl: string | undefined;
    if (thumbnailFile) {
      thumbnailUrl = await uploadVideoThumbnail(thumbnailFile, videoId, userId);
    }

    // Verify auth user matches userId for RLS policy
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
    
    if (authError) {
      console.error('[uploadVideoAction] Auth error when getting user:', {
        message: authError.message,
        status: authError.status,
      });
      return { success: false, videoId: null, error: `Authentication failed: ${authError.message}` };
    }

    if (!authUser) {
      console.error('[uploadVideoAction] No authenticated user found. RLS policy will reject insert.');
      return { success: false, videoId: null, error: 'No authenticated user found. Please ensure you are logged in.' };
    }

    console.log('[uploadVideoAction] Auth check:', {
      authUserId: authUser.id,
      userId,
      match: authUser.id === userId,
    });

    if (authUser.id !== userId) {
      console.error('[uploadVideoAction] User ID mismatch:', {
        authUserId: authUser.id,
        providedUserId: userId,
      });
      return { success: false, videoId: null, error: 'User ID mismatch: authenticated user does not match provided user ID' };
    }

    // Create public video record
    const insertData = {
      id: videoId,
      user_id: userId,
      title: description || 'Untitled Video',
      is_public: true,
      has_video: true,
      video_url: videoUrl,
      video_thumbnail_url: thumbnailUrl,
      video_description: description || undefined,
      video_duration: duration,
    };

    console.log('[uploadVideoAction] Inserting story:', {
      ...insertData,
      video_url: videoUrl ? 'exists' : 'missing',
      video_thumbnail_url: thumbnailUrl ? 'exists' : 'missing',
    });

    const { data: insertedStory, error: storyError } = await supabase
      .from('stories')
      .insert(insertData)
      .select()
      .single();

    if (storyError) {
      console.error('[uploadVideoAction] Insert error:', {
        message: storyError.message,
        code: storyError.code,
        details: storyError.details,
        hint: storyError.hint,
        authUserId: authUser.id,
        userId,
      });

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
