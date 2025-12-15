/**
 * Story Storage API
 * Backward-compatible API for story storage operations
 * 
 * This module provides the same function signatures as the original implementation
 * but delegates to the new repository-based architecture for improved:
 * - Separation of concerns
 * - Testability
 * - Observability
 * - Error handling
 * 
 * @module services/storage/storyStorage
 */

import { getAudioRepository } from './repositories/AudioRepository';
import { getImageRepository } from './repositories/ImageRepository';
import { getStoryStorageRepository } from './repositories/StoryStorageRepository';

// Re-export errors for backward compatibility
export { DatabaseError as StorageError, ValidationError } from '@/lib/neon/utils/errors';

/**
 * Upload audio file to Backblaze B2 Storage
 * 
 * @param file - Audio file to upload
 * @param storyId - Story ID
 * @param userId - User ID (must match authenticated user)
 * @param options - Upload options
 * @returns Public URL of the uploaded audio file
 * 
 * @example
 * ```ts
 * const audioUrl = await uploadAudio(file, storyId, userId);
 * ```
 */
export async function uploadAudio(
  file: File,
  storyId: string,
  userId: string,
  options: {
    upsert?: boolean;
    contentType?: string;
    fileExtension?: string;
  } = {}
): Promise<string> {
  const repo = getAudioRepository();
  const result = await repo.uploadFromFile(file, storyId, userId, {
    upsert: options.upsert,
    contentType: options.contentType,
    fileExtension: options.fileExtension,
  });
  return result.publicUrl;
}

/**
 * Upload audio from Blob to Backblaze B2 Storage
 * 
 * @param blob - Audio blob to upload
 * @param storyId - Story ID
 * @param userId - User ID (must match authenticated user)
 * @param options - Upload options
 * @returns Public URL of the uploaded audio file
 * 
 * @example
 * ```ts
 * const audioUrl = await uploadAudioFromBlob(blob, storyId, userId);
 * ```
 */
export async function uploadAudioFromBlob(
  blob: Blob,
  storyId: string,
  userId: string,
  options: {
    upsert?: boolean;
    contentType?: string;
    fileExtension?: string;
  } = {}
): Promise<string> {
  const repo = getAudioRepository();
  const result = await repo.uploadFromBlob(blob, storyId, userId, {
    upsert: options.upsert,
    contentType: options.contentType,
    fileExtension: options.fileExtension,
  });
  return result.publicUrl;
}

/**
 * Upload image URL to Backblaze B2 Storage
 * Downloads the image from the URL and uploads it to Backblaze B2
 * 
 * @param imageUrl - URL of the image to download and upload
 * @param storyId - Story ID
 * @param pageId - Page ID
 * @param userId - User ID (must match authenticated user)
 * @returns Public URL of the uploaded image
 * 
 * @example
 * ```ts
 * const imageUrl = await uploadImageFromUrl('https://replicate.delivery/...', storyId, pageId, userId);
 * ```
 */
export async function uploadImageFromUrl(
  imageUrl: string,
  storyId: string,
  pageId: string,
  userId: string
): Promise<string> {
  const repo = getImageRepository();
  const result = await repo.uploadFromUrl(imageUrl, storyId, pageId, userId);
  return result.publicUrl;
}

/**
 * Upload image to Backblaze B2 Storage
 * 
 * @param base64Data - Base64 encoded image data
 * @param storyId - Story ID
 * @param pageId - Page ID
 * @param userId - User ID (must match authenticated user)
 * @returns Public URL of the uploaded image
 * 
 * @example
 * ```ts
 * const imageUrl = await uploadImage(base64Data, storyId, pageId, userId);
 * ```
 */
export async function uploadImage(
  base64Data: string,
  storyId: string,
  pageId: string,
  userId: string
): Promise<string> {
  const repo = getImageRepository();
  const result = await repo.uploadFromBase64(base64Data, storyId, pageId, userId);
  return result.publicUrl;
}

/**
 * Get audio URL from storage
 * 
 * @param userId - User ID
 * @param storyId - Story ID
 * @param options - Options for retrieval
 * @returns Public URL of the audio file, or null if not found
 * 
 * @example
 * ```ts
 * const audioUrl = await getAudioUrl(userId, storyId);
 * ```
 */
export async function getAudioUrl(
  userId: string,
  storyId: string,
  options: {
    fileExtension?: string;
  } = {}
): Promise<string | null> {
  const repo = getAudioRepository();
  return repo.getUrl(userId, storyId, options);
}

/**
 * Get image URL from storage
 * 
 * @param userId - User ID
 * @param storyId - Story ID
 * @param pageId - Page ID
 * @returns Public URL of the image file, or null if not found
 * 
 * @example
 * ```ts
 * const imageUrl = await getImageUrl(userId, storyId, pageId);
 * ```
 */
export async function getImageUrl(
  userId: string,
  storyId: string,
  pageId: string
): Promise<string | null> {
  const repo = getImageRepository();
  return repo.getUrl(userId, storyId, pageId);
}

/**
 * Delete audio from storage
 * 
 * @param storyId - Story ID
 * @param userId - User ID (must match authenticated user)
 * 
 * @example
 * ```ts
 * await deleteAudio(storyId, userId);
 * ```
 */
export async function deleteAudio(storyId: string, userId: string): Promise<void> {
  const repo = getAudioRepository();
  await repo.delete(storyId, userId);
}

/**
 * Delete image from storage
 * 
 * @param storyId - Story ID
 * @param pageId - Page ID
 * @param userId - User ID (must match authenticated user)
 * 
 * @example
 * ```ts
 * await deleteImage(storyId, pageId, userId);
 * ```
 */
export async function deleteImage(
  storyId: string,
  pageId: string,
  userId: string
): Promise<void> {
  const repo = getImageRepository();
  await repo.delete(storyId, pageId, userId);
}

/**
 * Delete all files for a story (audio and images)
 * 
 * @param storyId - Story ID
 * @param userId - User ID (must match authenticated user)
 * 
 * @example
 * ```ts
 * await deleteStoryFiles(storyId, userId);
 * ```
 */
export async function deleteStoryFiles(
  storyId: string,
  userId: string
): Promise<void> {
  const repo = getStoryStorageRepository();
  await repo.deleteAllFiles(storyId, userId);
}
