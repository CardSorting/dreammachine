/**
 * Abstract video storage repository
 * Provides a clean interface for video storage operations
 * Following Repository pattern for testability and extensibility
 * 
 * ⚠️ SERVER-ONLY: This module can only be used in server-side code.
 * This file should only be imported server-side. Use dynamic imports
 * when loading from client-accessible code paths.
 */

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
  protected async getSupabaseClient() {
    // Dynamic import to avoid importing server-only code in client components
    const { createClient } = await import('@/lib/supabase/server');
    return createClient();
  }

  protected getStorageBucket(): string {
    return supabaseConfig.storage.videos;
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

    const supabase = await this.getSupabaseClient();
    const filePath = `${userId}/${storyId}/${fileName}`;
    const fullPath = `${this.getStorageBucket()}/${filePath}`;

    const { error: uploadError } = await supabase.storage
      .from(this.getStorageBucket())
      .upload(fullPath, blob, {
        cacheControl: '3600',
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
    } = supabase.storage.from(this.getStorageBucket()).getPublicUrl(fullPath);

    return publicUrl;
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

    const supabase = await this.getSupabaseClient();
    const filePath = `${userId}/${storyId}/${fileName}`;
    const fullPath = `${this.getStorageBucket()}/${filePath}`;

    // Check if file exists
    const { data, error } = await supabase.storage
      .from(this.getStorageBucket())
      .list(`${userId}/${storyId}`, {
        limit: 1,
        search: fileName,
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
    } = supabase.storage.from(this.getStorageBucket()).getPublicUrl(fullPath);

    return publicUrl;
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

    const supabase = await this.getSupabaseClient();
    const filePath = `${userId}/${storyId}/${fileName}`;

    const { error: deleteError } = await supabase.storage
      .from(this.getStorageBucket())
      .remove([filePath]);

    if (deleteError) {
      throw new StorageError(
        `Failed to delete video: ${deleteError.message}`,
        (deleteError as any).statusCode,
        deleteError
      );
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

    const supabase = await this.getSupabaseClient();
    const fileName = `${userId}/${storyId}/thumbnail.png`;
    const filePath = `${this.getStorageBucket()}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from(this.getStorageBucket())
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
    } = supabase.storage.from(this.getStorageBucket()).getPublicUrl(filePath);

    return publicUrl;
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
