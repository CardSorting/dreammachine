/**
 * Storage Path Builder
 * Centralized path construction for storage operations
 * Ensures consistent path formatting across the application
 * 
 * @module services/storage/core/paths
 */

import { STORAGE_BUCKETS, AUDIO_EXTENSIONS, IMAGE_EXTENSIONS } from './config';
import type { StoragePath } from './types';

/**
 * Build storage path for audio files
 * 
 * @param userId - User ID
 * @param storyId - Story ID
 * @param extension - File extension (default: 'mp3')
 * @returns Storage path components
 */
export function buildAudioPath(
  userId: string,
  storyId: string,
  extension: string = 'mp3'
): StoragePath {
  const path = `${userId}/${storyId}/audio.${extension}`;
  
  return {
    bucket: STORAGE_BUCKETS.AUDIO,
    path,
    fullPath: `${STORAGE_BUCKETS.AUDIO}/${path}`,
  };
}

/**
 * Build storage path for image files
 * 
 * @param userId - User ID
 * @param storyId - Story ID
 * @param pageId - Page ID
 * @param extension - File extension (default: 'png')
 * @returns Storage path components
 */
export function buildImagePath(
  userId: string,
  storyId: string,
  pageId: string,
  extension: string = 'png'
): StoragePath {
  const path = `${userId}/${storyId}/${pageId}.${extension}`;
  
  return {
    bucket: STORAGE_BUCKETS.IMAGES,
    path,
    fullPath: `${STORAGE_BUCKETS.IMAGES}/${path}`,
  };
}

/**
 * Build storage path for video files
 * 
 * @param userId - User ID
 * @param storyId - Story ID
 * @param filename - Video filename (default: 'video.mp4')
 * @returns Storage path components
 */
export function buildVideoPath(
  userId: string,
  storyId: string,
  filename: string = 'video.mp4'
): StoragePath {
  const path = `${userId}/${storyId}/${filename}`;
  
  return {
    bucket: STORAGE_BUCKETS.VIDEOS,
    path,
    fullPath: `${STORAGE_BUCKETS.VIDEOS}/${path}`,
  };
}

/**
 * Build storage path for avatar files
 * 
 * @param userId - User ID
 * @param extension - File extension (default: 'png')
 * @returns Storage path components
 */
export function buildAvatarPath(
  userId: string,
  extension: string = 'png'
): StoragePath {
  const path = `${userId}/avatar.${extension}`;
  
  return {
    bucket: STORAGE_BUCKETS.AVATARS,
    path,
    fullPath: `${STORAGE_BUCKETS.AVATARS}/${path}`,
  };
}

/**
 * Build directory path for story files
 * 
 * @param userId - User ID
 * @param storyId - Story ID
 * @returns Directory path
 */
export function buildStoryDirectory(userId: string, storyId: string): string {
  return `${userId}/${storyId}`;
}

/**
 * Parse a full storage path into components
 * 
 * @param fullPath - Full storage path (e.g., "story-images/userId/storyId/page-0.png")
 * @returns Parsed path components
 */
export function parseStoragePath(fullPath: string): {
  bucket: string;
  path: string;
  userId?: string;
  storyId?: string;
  filename: string;
} {
  const parts = fullPath.split('/');
  const bucket = parts[0];
  const path = parts.slice(1).join('/');
  const filename = parts[parts.length - 1];
  
  // Try to extract userId and storyId from path structure
  // Expected: bucket/userId/storyId/filename
  let userId: string | undefined;
  let storyId: string | undefined;
  
  if (parts.length >= 4) {
    userId = parts[1];
    storyId = parts[2];
  }
  
  return { bucket, path, userId, storyId, filename };
}

/**
 * Get all possible audio paths for a story (trying different extensions)
 * 
 * @param userId - User ID
 * @param storyId - Story ID
 * @returns Array of possible audio paths
 */
export function getPossibleAudioPaths(
  userId: string,
  storyId: string
): StoragePath[] {
  return AUDIO_EXTENSIONS.map(ext => buildAudioPath(userId, storyId, ext));
}

/**
 * Get all possible image paths for a page (trying different extensions)
 * 
 * @param userId - User ID
 * @param storyId - Story ID
 * @param pageId - Page ID
 * @returns Array of possible image paths
 */
export function getPossibleImagePaths(
  userId: string,
  storyId: string,
  pageId: string
): StoragePath[] {
  return IMAGE_EXTENSIONS.map(ext => buildImagePath(userId, storyId, pageId, ext));
}

/**
 * Extract file extension from filename or path
 * 
 * @param filenameOrPath - Filename or full path
 * @returns File extension without dot
 */
export function extractExtension(filenameOrPath: string): string {
  const lastDot = filenameOrPath.lastIndexOf('.');
  if (lastDot === -1 || lastDot === filenameOrPath.length - 1) {
    return '';
  }
  return filenameOrPath.slice(lastDot + 1).toLowerCase();
}

/**
 * Sanitize filename for storage
 * Removes special characters and normalizes
 * 
 * @param filename - Original filename
 * @returns Sanitized filename
 */
export function sanitizeFilename(filename: string): string {
  // Remove path traversal attempts
  let sanitized = filename.replace(/\.\./g, '');
  
  // Replace special characters with underscores
  sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, '_');
  
  // Remove multiple consecutive underscores
  sanitized = sanitized.replace(/_+/g, '_');
  
  // Remove leading/trailing underscores
  sanitized = sanitized.replace(/^_+|_+$/g, '');
  
  return sanitized || 'file';
}
