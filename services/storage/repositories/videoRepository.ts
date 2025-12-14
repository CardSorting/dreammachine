/**
 * Abstract video storage repository
 * Provides a clean interface for video storage operations
 * Following Repository pattern for testability and extensibility
 * 
 * ⚠️ SERVER-ONLY: This module can only be used in server-side code.
 * This file should only be imported server-side. Use dynamic imports
 * when loading from client-accessible code paths.
 */

import { backblazeConfig } from '../core/backblaze-config';
import { uploadToB2, deleteFromB2, fileExistsInB2, getB2FileUrl } from '../core/backblaze-client';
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
 * Base video repository interface
 */
export interface IVideoRepository {
  uploadVideo(blob: Blob, storyId: string, userId: string, fileName?: string): Promise<string>;
  getVideoUrl(storyId: string, userId: string, fileName?: string): Promise<string | null>;
  deleteVideo(storyId: string, userId: string, fileName?: string): Promise<void>;
  uploadThumbnail(thumbnailBlob: Blob, storyId: string, userId: string): Promise<string>;
  getThumbnailUrl(storyId: string, userId: string): Promise<string | null>;
}

/**
 * Shared validation utilities
 */
export class VideoValidation {
  static validateFileSize(blob: Blob, maxSize: number, type: string): void {
    if (blob.size > maxSize) {
      throw new ValidationError(
        `${type} exceeds maximum size of ${maxSize / 1024 / 1024}MB`,
        'file.size',
        blob.size
      );
    }
  }

  static validateInputs(storyId: string | undefined, userId: string | undefined): void {
    if (!storyId || !userId) {
      throw new ValidationError('Story ID and User ID are required');
    }
  }

  static async validateUserAuth(userId: string): Promise<void> {
    // Dynamic import to avoid importing server-only code in client components
    const { requireServerUserId } = await import('@/lib/supabase/auth/server');
    const authenticatedUserId = await requireServerUserId();
    if (authenticatedUserId !== userId) {
      throw new StorageError('Unauthorized: User does not match', 401);
    }
  }
}

/**
 * Base video repository implementation
 */
export class VideoRepository implements IVideoRepository {
  protected getStorageBucket(): string {
    return backblazeConfig.storage.videos;
  }

  /**
   * Upload a video file
   */
  async uploadVideo(
    blob: Blob,
    storyId: string,
    userId: string,
    fileName: string = 'video.mp4'
  ): Promise<string> {
    VideoValidation.validateFileSize(blob, MAX_VIDEO_SIZE, 'Video file');
    VideoValidation.validateInputs(storyId, userId);
    await VideoValidation.validateUserAuth(userId);

    const bucketFolder = this.getStorageBucket();
    const filePath = `${userId}/${storyId}/${fileName}`;

    try {
      const publicUrl = await uploadToB2(bucketFolder, filePath, blob, {
        contentType: 'video/mp4',
        cacheControl: '3600',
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
   * Get video URL
   */
  async getVideoUrl(
    storyId: string,
    userId: string,
    fileName: string = 'video.mp4'
  ): Promise<string | null> {
    VideoValidation.validateInputs(storyId, userId);

    const bucketFolder = this.getStorageBucket();
    const filePath = `${userId}/${storyId}/${fileName}`;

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
   * Delete video
   */
  async deleteVideo(
    storyId: string,
    userId: string,
    fileName: string = 'video.mp4'
  ): Promise<void> {
    VideoValidation.validateInputs(storyId, userId);
    await VideoValidation.validateUserAuth(userId);

    const bucketFolder = this.getStorageBucket();
    const filePath = `${userId}/${storyId}/${fileName}`;

    try {
      await deleteFromB2(bucketFolder, filePath);
    } catch (error: any) {
      // Ignore 404 errors (file doesn't exist)
      if (error.$metadata?.httpStatusCode !== 404) {
        throw new StorageError(
          `Failed to delete video: ${error.message || String(error)}`,
          error.statusCode || error.$metadata?.httpStatusCode || 500,
          error
        );
      }
    }
  }

  /**
   * Upload thumbnail
   */
  async uploadThumbnail(
    thumbnailBlob: Blob,
    storyId: string,
    userId: string
  ): Promise<string> {
    VideoValidation.validateFileSize(thumbnailBlob, MAX_THUMBNAIL_SIZE, 'Thumbnail');
    VideoValidation.validateInputs(storyId, userId);
    await VideoValidation.validateUserAuth(userId);

    const bucketFolder = this.getStorageBucket();
    const filePath = `${userId}/${storyId}/thumbnail.png`;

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
   * Get thumbnail URL
   */
  async getThumbnailUrl(storyId: string, userId: string): Promise<string | null> {
    return this.getVideoUrl(storyId, userId, 'thumbnail.png');
  }
}

/**
 * Singleton repository instance
 */
let videoRepositoryInstance: VideoRepository | null = null;

export function getVideoRepository(): VideoRepository {
  if (!videoRepositoryInstance) {
    videoRepositoryInstance = new VideoRepository();
  }
  return videoRepositoryInstance;
}
