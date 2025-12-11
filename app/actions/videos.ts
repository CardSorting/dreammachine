'use server';

import { requireServerUserId } from '@/lib/supabase/auth/server';
import { getErrorMessage } from '@/lib/supabase/errors';
import * as storyService from '@/lib/supabase/server/services/storyService';
import { uploadVideo, uploadVideoThumbnail } from '@/services/storage/videoStorage';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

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

    revalidatePath('/dashboard');
    revalidatePath('/feed');
    revalidatePath(`/stories/${storyId}`);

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
    const { error } = await supabase.rpc('increment_video_views' as any, {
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
    // This allows the video to be displayed in feed/dashboard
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
        pages: [], // Empty pages array since we're not using story structure
      })
      .select()
      .single();

    if (storyError) {
      return { success: false, videoId: null, error: getErrorMessage(storyError) };
    }

    revalidatePath('/dashboard');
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
