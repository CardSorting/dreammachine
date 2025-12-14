/**
 * Server-side storage operations for story videos
 * 
 * This module handles all Backblaze B2 storage operations for video files.
 * All operations are server-side only and use proper authentication.
 */

import { requireServerUserId } from '@/lib/supabase/auth/server';
import { backblazeConfig } from './core/backblaze-config';
import { uploadToB2, deleteFromB2, fileExistsInB2, listFilesInB2, getB2FileUrl } from './core/backblaze-client';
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
 * Upload video file to Backblaze B2 Storage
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

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const filePath = `${userId}/${storyId}/video.mp4`;
  const bucketFolder = backblazeConfig.storage.videos;

  try {
    const publicUrl = await uploadToB2(bucketFolder, filePath, blob, {
      contentType: 'video/mp4',
      cacheControl: '31536000', // 1 year - videos rarely change
    });

    return publicUrl;
  } catch (error: any) {
    throw new StorageError(
      `Failed to upload video: ${error.message || String(error)}`,
      error.statusCode || error.$metadata?.httpStatusCode || 500,
      error
    );
  }
}


/**
 * Upload video thumbnail to Backblaze B2 Storage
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

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const filePath = `${userId}/${storyId}/thumbnail.png`;
  const bucketFolder = backblazeConfig.storage.videos;

  try {
    const publicUrl = await uploadToB2(bucketFolder, filePath, thumbnailBlob, {
      contentType: 'image/png',
      cacheControl: '3600',
    });

    return publicUrl;
  } catch (error: any) {
    throw new StorageError(
      `Failed to upload thumbnail: ${error.message || String(error)}`,
      error.statusCode || error.$metadata?.httpStatusCode || 500,
      error
    );
  }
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

  const filePath = `${userId}/${storyId}/video.mp4`;
  const bucketFolder = backblazeConfig.storage.videos;

  try {
    const exists = await fileExistsInB2(bucketFolder, filePath);
    
    if (!exists) {
      return null;
    }

    return getB2FileUrl(bucketFolder, filePath);
  } catch (error: any) {
    throw new StorageError(
      `Failed to check video: ${error.message || String(error)}`,
      error.statusCode || error.$metadata?.httpStatusCode || 500,
      error
    );
  }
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

  const filePath = `${userId}/${storyId}/thumbnail.png`;
  const bucketFolder = backblazeConfig.storage.videos;

  try {
    const exists = await fileExistsInB2(bucketFolder, filePath);
    
    if (!exists) {
      return null;
    }

    return getB2FileUrl(bucketFolder, filePath);
  } catch (error: any) {
    throw new StorageError(
      `Failed to check thumbnail: ${error.message || String(error)}`,
      error.statusCode || error.$metadata?.httpStatusCode || 500,
      error
    );
  }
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

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const bucketFolder = backblazeConfig.storage.videos;
  const videoPath = `${userId}/${storyId}/video.mp4`;
  const thumbnailPath = `${userId}/${storyId}/thumbnail.png`;

  try {
    // Delete both files
    await Promise.all([
      deleteFromB2(bucketFolder, videoPath).catch(() => {
        // Ignore errors if file doesn't exist
      }),
      deleteFromB2(bucketFolder, thumbnailPath).catch(() => {
        // Ignore errors if file doesn't exist
      }),
    ]);
  } catch (error: any) {
    throw new StorageError(
      `Failed to delete video: ${error.message || String(error)}`,
      error.statusCode || error.$metadata?.httpStatusCode || 500,
      error
    );
  }
}
