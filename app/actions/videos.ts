'use server';

import { requireServerUserId } from '@/lib/supabase/auth/server';
import { getErrorMessage } from '@/lib/supabase/errors';
import * as storyService from '@/lib/supabase/server/services/storyService';
import { uploadVideo, uploadVideoThumbnail } from '@/services/storage/videoStorage';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

/**
 * Upload video and update story record
 * 
 * @param storyId - Story ID
 * @param videoBlob - Video blob (as FormData)
 * @param thumbnailBlob - Thumbnail blob (as FormData, optional)
 * @param videoDescription - Video description/caption
 * @param videoDuration - Video duration in seconds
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

    revalidatePath('/stories');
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
