/**
 * Server-side storage operations for user avatars
 * 
 * This module handles all Backblaze B2 storage operations for user avatar images.
 * All operations are server-side only and use proper authentication.
 */

import { requireServerUserId } from '@/lib/supabase/auth/server';
import { backblazeConfig } from './core/backblaze-config';
import { uploadToB2, deleteFromB2 } from './core/backblaze-client';
import { StorageError, ValidationError } from '@/lib/supabase/errors';

/**
 * Maximum file sizes (in bytes)
 */
const MAX_AVATAR_SIZE = 5 * 1024 * 1024; // 5MB

/**
 * Allowed MIME types for avatars
 */
const ALLOWED_AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

/**
 * Maximum image dimensions (for validation)
 */
const MAX_AVATAR_DIMENSION = 2048; // 2048x2048 pixels

/**
 * Validate image file
 */
function validateImageFile(file: File): void {
  // Check file type
  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    throw new ValidationError(
      `Invalid image type. Allowed types: ${ALLOWED_AVATAR_TYPES.join(', ')}`,
      'file.type',
      file.type
    );
  }

  // Check file size
  if (file.size > MAX_AVATAR_SIZE) {
    throw new ValidationError(
      `Image exceeds maximum size of ${MAX_AVATAR_SIZE / 1024 / 1024}MB`,
      'file.size',
      file.size
    );
  }

  // Validate file name
  if (!file.name || file.name.length === 0) {
    throw new ValidationError('File name is required', 'file.name', file.name);
  }

  // Check for dangerous file extensions
  const extension = file.name.split('.').pop()?.toLowerCase();
  const dangerousExtensions = ['exe', 'bat', 'cmd', 'com', 'pif', 'scr', 'vbs', 'js', 'jar'];
  if (extension && dangerousExtensions.includes(extension)) {
    throw new ValidationError('File type not allowed', 'file.extension', extension);
  }
}


/**
 * Upload avatar image to Backblaze B2 Storage
 * 
 * @param file - Image file to upload
 * @param userId - User ID (must match authenticated user)
 * @returns Public URL of the uploaded avatar
 * @throws {StorageError} If upload fails
 * @throws {ValidationError} If file validation fails
 * 
 * @example
 * ```ts
 * const avatarUrl = await uploadAvatar(file, userId);
 * ```
 */
export async function uploadAvatar(
  file: File,
  userId: string
): Promise<string> {
  // Validate inputs
  if (!file || !userId) {
    throw new ValidationError('File and User ID are required');
  }

  // Validate file
  validateImageFile(file);

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  // Determine file extension from MIME type
  const mimeToExt: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
  };
  const fileExt = mimeToExt[file.type] || 'jpg';

  // Create unique filename: userId/avatar.{ext}
  const fileName = `avatar.${fileExt}`;
  const filePath = `${userId}/${fileName}`;
  const bucketFolder = backblazeConfig.storage.avatars;

  // Convert File to Blob for upload
  const blob = await file.arrayBuffer();
  const fileBlob = new Blob([blob], { type: file.type });

  try {
    const publicUrl = await uploadToB2(bucketFolder, filePath, fileBlob, {
      contentType: file.type,
      cacheControl: '3600',
    });

    return publicUrl;
  } catch (error: any) {
    throw new StorageError(
      `Failed to upload avatar: ${error.message || String(error)}`,
      error.statusCode || error.$metadata?.httpStatusCode || 500,
      error
    );
  }
}

/**
 * Delete avatar from storage
 * 
 * @param userId - User ID (must match authenticated user)
 * @throws {StorageError} If deletion fails
 * 
 * @example
 * ```ts
 * await deleteAvatar(userId);
 * ```
 */
export async function deleteAvatar(userId: string): Promise<void> {
  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const bucketFolder = backblazeConfig.storage.avatars;

  // Try to delete all possible avatar formats
  const extensions = ['png', 'jpg', 'jpeg', 'webp'];
  const deletePromises = extensions.map((ext) => {
    const filePath = `${userId}/avatar.${ext}`;
    return deleteFromB2(bucketFolder, filePath).catch(() => {
      // Ignore errors if file doesn't exist
    });
  });

  await Promise.all(deletePromises);
}
