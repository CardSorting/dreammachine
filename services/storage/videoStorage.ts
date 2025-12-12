/**
 * Server-side storage operations for story videos
 * 
 * This module handles all Supabase Storage operations for video files.
 * All operations are server-side only and use the server client with proper authentication.
 */

import { createClient } from '@/lib/supabase/server';
import { requireServerUserId } from '@/lib/supabase/auth/server';
import { supabaseConfig } from '@/lib/supabase/config';
import { StorageError, ValidationError } from '@/lib/supabase/errors';

/**
 * Maximum file sizes (in bytes)
 */
const MAX_VIDEO_SIZE = 200 * 1024 * 1024; // 200MB
const MAX_THUMBNAIL_SIZE = 5 * 1024 * 1024; // 5MB

/**
 * Allowed MIME types
 */
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const ALLOWED_THUMBNAIL_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

/**
 * Upload video file to Supabase Storage
 * 
 * @param blob - Video blob to upload
 * @param storyId - Story ID
 * @param userId - User ID (must match authenticated user)
 * @returns Public URL of the uploaded video file
 * @throws {StorageError} If upload fails
 * @throws {ValidationError} If file validation fails
 * 
 * @example
 * ```ts
 * const videoUrl = await uploadVideo(blob, storyId, userId);
 * ```
 */
export async function uploadVideo(
  blob: Blob,
  storyId: string,
  userId: string
): Promise<string> {
  // Validate file
  if (blob.size > MAX_VIDEO_SIZE) {
    throw new ValidationError(
      `Video file exceeds maximum size of ${MAX_VIDEO_SIZE / 1024 / 1024}MB`,
      'file.size',
      blob.size
    );
  }

  // Validate inputs
  if (!storyId || !userId) {
    throw new ValidationError('Story ID and User ID are required');
  }

  const supabase = await createClient();

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const fileName = `${userId}/${storyId}/video.mp4`;
  // Note: filePath should NOT include bucket name, only the path within the bucket
  const filePath = fileName;

  const { error: uploadError } = await supabase.storage
    .from(supabaseConfig.storage.videos)
    .upload(filePath, blob, {
      cacheControl: '31536000', // 1 year - videos rarely change
      upsert: true,
      contentType: 'video/mp4',
    });

  if (uploadError) {
    throw new StorageError(
      `Failed to upload video: ${uploadError.message}`,
      (uploadError as any).statusCode,
      uploadError
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(supabaseConfig.storage.videos).getPublicUrl(filePath);

  return publicUrl;
}


/**
 * Upload video thumbnail to Supabase Storage
 * 
 * @param thumbnailBlob - Thumbnail image blob
 * @param storyId - Story ID
 * @param userId - User ID (must match authenticated user)
 * @returns Public URL of the uploaded thumbnail
 * @throws {StorageError} If upload fails
 * @throws {ValidationError} If file validation fails
 */
export async function uploadVideoThumbnail(
  thumbnailBlob: Blob,
  storyId: string,
  userId: string
): Promise<string> {
  // Validate file
  if (thumbnailBlob.size > MAX_THUMBNAIL_SIZE) {
    throw new ValidationError(
      `Thumbnail exceeds maximum size of ${MAX_THUMBNAIL_SIZE / 1024 / 1024}MB`,
      'file.size',
      thumbnailBlob.size
    );
  }

  // Validate inputs
  if (!storyId || !userId) {
    throw new ValidationError('Story ID and User ID are required');
  }

  const supabase = await createClient();

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const fileName = `${userId}/${storyId}/thumbnail.png`;
  const filePath = `${supabaseConfig.storage.videos}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(supabaseConfig.storage.videos)
    .upload(filePath, thumbnailBlob, {
      cacheControl: '3600',
      upsert: true,
      contentType: 'image/png',
    });

  if (uploadError) {
    throw new StorageError(
      `Failed to upload thumbnail: ${uploadError.message}`,
      (uploadError as any).statusCode,
      uploadError
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(supabaseConfig.storage.videos).getPublicUrl(filePath);

  return publicUrl;
}

/**
 * Get video URL from storage
 * 
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns Public URL of the video file, or null if not found
 * @throws {StorageError} If operation fails
 * 
 * @example
 * ```ts
 * const videoUrl = await getVideoUrl(storyId, userId);
 * ```
 */
export async function getVideoUrl(
  storyId: string,
  userId: string
): Promise<string | null> {
  if (!storyId || !userId) {
    throw new ValidationError('Story ID and User ID are required');
  }

  const supabase = await createClient();

  const fileName = `${userId}/${storyId}/video.mp4`;
  const filePath = `${supabaseConfig.storage.videos}/${fileName}`;

  // Check if file exists
  const { data, error } = await supabase.storage
    .from(supabaseConfig.storage.videos)
    .list(`${userId}/${storyId}`, {
      limit: 1,
      search: 'video.mp4',
    });

  if (error) {
    throw new StorageError(
      `Failed to check video: ${error.message}`,
      (error as any).statusCode,
      error
    );
  }

  if (!data || data.length === 0) {
    return null;
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(supabaseConfig.storage.videos).getPublicUrl(filePath);

  return publicUrl;
}

/**
 * Get video thumbnail URL from storage
 * 
 * @param storyId - Story ID
 * @param userId - User ID
 * @returns Public URL of the thumbnail, or null if not found
 * @throws {StorageError} If operation fails
 */
export async function getVideoThumbnailUrl(
  storyId: string,
  userId: string
): Promise<string | null> {
  if (!storyId || !userId) {
    throw new ValidationError('Story ID and User ID are required');
  }

  const supabase = await createClient();

  const fileName = `${userId}/${storyId}/thumbnail.png`;
  const filePath = `${supabaseConfig.storage.videos}/${fileName}`;

  // Check if file exists
  const { data, error } = await supabase.storage
    .from(supabaseConfig.storage.videos)
    .list(`${userId}/${storyId}`, {
      limit: 1,
      search: 'thumbnail.png',
    });

  if (error) {
    throw new StorageError(
      `Failed to check thumbnail: ${error.message}`,
      (error as any).statusCode,
      error
    );
  }

  if (!data || data.length === 0) {
    return null;
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(supabaseConfig.storage.videos).getPublicUrl(filePath);

  return publicUrl;
}

/**
 * Delete video from storage
 * 
 * @param storyId - Story ID
 * @param userId - User ID (must match authenticated user)
 * @throws {StorageError} If deletion fails
 * 
 * @example
 * ```ts
 * await deleteVideo(storyId, userId);
 * ```
 */
export async function deleteVideo(storyId: string, userId: string): Promise<void> {
  if (!storyId || !userId) {
    throw new ValidationError('Story ID and User ID are required');
  }

  const supabase = await createClient();

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const videoPath = `${userId}/${storyId}/video.mp4`;
  const thumbnailPath = `${userId}/${storyId}/thumbnail.png`;

  const { error: deleteError } = await supabase.storage
    .from(supabaseConfig.storage.videos)
    .remove([videoPath, thumbnailPath]);

  if (deleteError) {
    throw new StorageError(
      `Failed to delete video: ${deleteError.message}`,
      (deleteError as any).statusCode,
      deleteError
    );
  }
}
