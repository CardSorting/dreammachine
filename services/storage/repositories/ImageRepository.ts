/**
 * Image Storage Repository
 * High-level operations for image file storage
 * 
 * @module services/storage/repositories/ImageRepository
 */

import type { ImageUploadOptions, UploadResult, DeleteResult } from '../core/types';
import { getAuthenticatedClient, getAuthenticatedClientWithUser } from '../core/auth';
import { validateRequiredParams, validateImageFile, validateUrl, validateBase64, getExtensionFromContentType } from '../core/validation';
import { buildImagePath, buildStoryDirectory, getPossibleImagePaths } from '../core/paths';
import { uploadToStorage, downloadFromUrl, base64ToBlob, deleteFromStorage, listFiles, getPublicUrl, getPublicUrlIfExists } from '../core/operations';
import { CACHE_CONTROL, STORAGE_BUCKETS } from '../core/config';
import { createLogger } from '@/services/shared/logging/ImageGenerationLogger';

const logger = createLogger('ImageRepository');

/**
 * Image Repository Interface
 */
export interface IImageRepository {
  uploadFromUrl(imageUrl: string, storyId: string, pageId: string, userId: string, options?: ImageUploadOptions): Promise<UploadResult>;
  uploadFromBase64(base64Data: string, storyId: string, pageId: string, userId: string, options?: ImageUploadOptions): Promise<UploadResult>;
  uploadFromBlob(blob: Blob, storyId: string, pageId: string, userId: string, options?: ImageUploadOptions): Promise<UploadResult>;
  getUrl(userId: string, storyId: string, pageId: string): Promise<string | null>;
  delete(storyId: string, pageId: string, userId: string): Promise<DeleteResult>;
  deleteAllForStory(storyId: string, userId: string): Promise<DeleteResult>;
}

/**
 * Image Repository Implementation
 * Encapsulates all image storage operations
 */
export class ImageRepository implements IImageRepository {
  /**
   * Upload image from URL (e.g., from Replicate)
   * Downloads the image and uploads to permanent storage
   * 
   * @param imageUrl - Source URL to download from
   * @param storyId - Story ID
   * @param pageId - Page ID
   * @param userId - User ID
   * @param options - Upload options
   * @returns Upload result with permanent URL
   */
  async uploadFromUrl(
    imageUrl: string,
    storyId: string,
    pageId: string,
    userId: string,
    options: ImageUploadOptions = {}
  ): Promise<UploadResult> {
    // Validate inputs
    validateRequiredParams({ imageUrl, storyId, pageId, userId }, ['imageUrl', 'storyId', 'pageId', 'userId']);
    validateUrl(imageUrl, 'imageUrl');

    logger.info('Uploading image from URL', {
      storyId,
      pageId,
      sourceUrl: imageUrl.substring(0, 60) + '...',
    });

    // Download image from URL
    // If download fails, the error will propagate up and the cache entry will be preserved
    // by the calling code in ImageUploadService
    let blob: Blob;
    let contentType: string;
    let size: number;
    
    try {
      const downloadResult = await downloadFromUrl(imageUrl);
      blob = downloadResult.blob;
      contentType = downloadResult.contentType;
      size = downloadResult.size;
    } catch (downloadError) {
      // Log detailed error for debugging cache purging issues
      logger.error('Failed to download image from URL', {
        storyId,
        pageId,
        sourceUrl: imageUrl.substring(0, 100),
        error: downloadError instanceof Error ? downloadError.message : String(downloadError),
        errorStack: downloadError instanceof Error ? downloadError.stack : undefined,
        // This error indicates the cache entry should be preserved
        preserveCache: true,
      });
      // Re-throw to allow upstream error handling to preserve cache
      throw downloadError;
    }

    // Validate downloaded image
    validateImageFile(size, contentType);

    // Authenticate user
    await getAuthenticatedClientWithUser(userId);

    // Build path with correct extension
    const extension = options.format || getExtensionFromContentType(contentType) as 'png' | 'jpg' | 'webp';
    const storagePath = buildImagePath(userId, storyId, pageId, extension);

    // Upload to storage
    const result = await uploadToStorage(storagePath, blob, {
      contentType,
      cacheControl: options.cacheControl || CACHE_CONTROL.STANDARD,
      upsert: options.upsert ?? true,
    });

    logger.info('Image uploaded from URL successfully', {
      storyId,
      pageId,
      publicUrl: result.publicUrl,
    });

    return result;
  }

  /**
   * Upload image from base64 data
   * 
   * @param base64Data - Base64 encoded image data
   * @param storyId - Story ID
   * @param pageId - Page ID
   * @param userId - User ID
   * @param options - Upload options
   * @returns Upload result with public URL
   */
  async uploadFromBase64(
    base64Data: string,
    storyId: string,
    pageId: string,
    userId: string,
    options: ImageUploadOptions = {}
  ): Promise<UploadResult> {
    // Validate inputs
    validateRequiredParams({ storyId, pageId, userId }, ['storyId', 'pageId', 'userId']);
    const cleanBase64 = validateBase64(base64Data, 'base64Data');

    // Convert to blob
    const contentType = options.contentType || 'image/png';
    const blob = base64ToBlob(cleanBase64, contentType);

    // Validate image
    validateImageFile(blob.size, contentType);

    // Authenticate user
    await getAuthenticatedClientWithUser(userId);

    // Build path
    const extension = options.format || getExtensionFromContentType(contentType) as 'png' | 'jpg' | 'webp';
    const storagePath = buildImagePath(userId, storyId, pageId, extension);

    logger.info('Uploading image from base64', {
      storyId,
      pageId,
      size: blob.size,
    });

    return uploadToStorage(storagePath, blob, {
      contentType,
      cacheControl: options.cacheControl || CACHE_CONTROL.STANDARD,
      upsert: options.upsert ?? true,
    });
  }

  /**
   * Upload image from blob
   * 
   * @param blob - Image blob
   * @param storyId - Story ID
   * @param pageId - Page ID
   * @param userId - User ID
   * @param options - Upload options
   * @returns Upload result with public URL
   */
  async uploadFromBlob(
    blob: Blob,
    storyId: string,
    pageId: string,
    userId: string,
    options: ImageUploadOptions = {}
  ): Promise<UploadResult> {
    // Validate inputs
    validateRequiredParams({ storyId, pageId, userId }, ['storyId', 'pageId', 'userId']);
    
    const contentType = options.contentType || blob.type || 'image/png';
    validateImageFile(blob.size, contentType);

    // Authenticate user
    await getAuthenticatedClientWithUser(userId);

    // Build path
    const extension = options.format || getExtensionFromContentType(contentType) as 'png' | 'jpg' | 'webp';
    const storagePath = buildImagePath(userId, storyId, pageId, extension);

    logger.info('Uploading image blob', {
      storyId,
      pageId,
      size: blob.size,
    });

    return uploadToStorage(storagePath, blob, {
      contentType,
      cacheControl: options.cacheControl || CACHE_CONTROL.STANDARD,
      upsert: options.upsert ?? true,
    });
  }

  /**
   * Get image URL for a page
   * Tries different extensions to find the image
   * 
   * @param userId - User ID
   * @param storyId - Story ID
   * @param pageId - Page ID
   * @returns Public URL or null if not found
   */
  async getUrl(
    userId: string,
    storyId: string,
    pageId: string
  ): Promise<string | null> {
    validateRequiredParams({ userId, storyId, pageId }, ['userId', 'storyId', 'pageId']);

    // Authenticate user
    await getAuthenticatedClientWithUser(userId);

    // Try all possible extensions
    const possiblePaths = getPossibleImagePaths(userId, storyId, pageId);
    
    for (const storagePath of possiblePaths) {
      const url = await getPublicUrlIfExists(storagePath);
      if (url) return url;
    }

    return null;
  }

  /**
   * Delete image for a page
   * 
   * @param storyId - Story ID
   * @param pageId - Page ID
   * @param userId - User ID
   * @returns Delete result
   */
  async delete(
    storyId: string,
    pageId: string,
    userId: string
  ): Promise<DeleteResult> {
    validateRequiredParams({ storyId, pageId, userId }, ['storyId', 'pageId', 'userId']);

    // Authenticate user
    await getAuthenticatedClient(userId);
    
    logger.info('Deleting image', { storyId, pageId });

    // Try to delete all possible extensions
    const possiblePaths = getPossibleImagePaths(userId, storyId, pageId);
    const pathsToDelete = possiblePaths.map(p => p.path);

    // Delete will silently ignore non-existent files
    return deleteFromStorage(STORAGE_BUCKETS.IMAGES, pathsToDelete);
  }

  /**
   * Delete all images for a story
   * 
   * @param storyId - Story ID
   * @param userId - User ID
   * @returns Delete result
   */
  async deleteAllForStory(storyId: string, userId: string): Promise<DeleteResult> {
    validateRequiredParams({ storyId, userId }, ['storyId', 'userId']);

    // Authenticate user
    await getAuthenticatedClient(userId);
    const directory = buildStoryDirectory(userId, storyId);

    logger.info('Deleting all images for story', { storyId, directory });

    // List all files in the directory
    const files = await listFiles(STORAGE_BUCKETS.IMAGES, directory);
    
    if (files.length === 0) {
      return {
        success: true,
        filesDeleted: 0,
        deletedPaths: [],
      };
    }

    const pathsToDelete = files.map(f => `${directory}/${f.name}`);
    return deleteFromStorage(STORAGE_BUCKETS.IMAGES, pathsToDelete);
  }
}

// Singleton instance
let imageRepositoryInstance: ImageRepository | null = null;

/**
 * Get the image repository instance
 */
export function getImageRepository(): IImageRepository {
  if (!imageRepositoryInstance) {
    imageRepositoryInstance = new ImageRepository();
  }
  return imageRepositoryInstance;
}
