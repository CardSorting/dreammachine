/**
 * Image Upload Service
 * Consolidated utility for uploading generated images to permanent storage
 * Extracts common upload logic from orchestrators for DRY compliance
 * 
 * Key Features:
 * - Uploads temporary Replicate URLs to permanent Supabase storage
 * - Updates Redis cache with permanent URLs for future lookups
 * - Provides finality guarantee - once uploaded, image is permanently available
 * 
 * @module services/shared/storage/ImageUploadService
 */

import { loggers } from '../logging';
// Re-export from existing utility to avoid duplication
import { isReplicateUrl as isReplicateUrlOriginal, needsImageUpload } from '../../../utils/imageUtils';

/**
 * Image upload options
 */
export interface ImageUploadOptions {
  /** Story ID */
  storyId: string;
  /** Page index (for page-specific images) */
  pageIndex: number;
  /** User ID for authorization */
  userId: string;
  /** Image URL to upload (typically from Replicate) */
  imageUrl: string;
  /** Image format for cache key */
  format?: 'square' | 'portrait';
  /** Original image prompt for cache key generation */
  imagePrompt?: string;
}

/**
 * Image upload result
 */
export interface ImageUploadResult {
  /** Whether the upload was successful */
  success: boolean;
  /** The permanent storage URL (or original URL if upload failed) */
  finalUrl: string;
  /** Whether the URL was uploaded to permanent storage */
  wasUploaded: boolean;
  /** Whether the cache was updated with the permanent URL */
  cacheUpdated: boolean;
  /** Error message if upload failed */
  error?: string;
}

/**
 * Check if a URL is a Replicate delivery URL
 * Re-exported from utils/imageUtils for convenience
 */
export function isReplicateUrl(url: string): boolean {
  return isReplicateUrlOriginal(url);
}

/**
 * Check if a URL needs to be uploaded to permanent storage
 * Uses the existing needsImageUpload utility
 */
export function needsPermanentStorage(url: string): boolean {
  return needsImageUpload(url);
}

/**
 * Upload image from URL to permanent storage (Supabase)
 * Also updates Redis cache with the permanent URL for future lookups
 * Gracefully handles failures by returning the original URL
 * 
 * Performance optimization: By caching the permanent URL, future requests
 * will hit the cache instead of regenerating the image.
 * 
 * @param options - Upload options
 * @returns Upload result with final URL
 */
export async function uploadImageToPermanentStorage(
  options: ImageUploadOptions
): Promise<ImageUploadResult> {
  const { storyId, pageIndex, userId, imageUrl, format = 'square', imagePrompt } = options;
  const logger = loggers.storage;

  // Skip upload if not a Replicate URL
  if (!needsPermanentStorage(imageUrl)) {
    return {
      success: true,
      finalUrl: imageUrl,
      wasUploaded: false,
      cacheUpdated: false,
    };
  }

  try {
    logger.info('Uploading image to permanent storage', {
      storyId,
      pageIndex,
      stage: 'upload_start',
    });

    // Dynamic import to avoid circular dependencies and keep this module lightweight
    const { uploadImageFromUrl } = await import('../../storage/storyStorage');
    
    const pageId = `page-${pageIndex}`;
    const permanentUrl = await uploadImageFromUrl(imageUrl, storyId, pageId, userId);

    logger.info('Image uploaded successfully', {
      storyId,
      pageIndex,
      stage: 'upload_complete',
    });

    // Update Redis cache with permanent URL for future lookups
    let cacheUpdated = false;
    if (imagePrompt) {
      try {
        // Dynamic import to avoid server-only code in client bundles
        if (typeof window === 'undefined') {
          const { getImageCacheService } = await import('../../../lib/redis/services/ImageCacheService');
          const { CacheKeyGenerator } = await import('../../imageBufferService/CacheKeyGenerator');
          
          const cacheService = getImageCacheService();
          const promptHash = CacheKeyGenerator.hashPrompt(imagePrompt);
          
          // Update cache with permanent URL (30 day TTL for permanent URLs)
          await cacheService.set(storyId, pageIndex, format, promptHash, permanentUrl, 30 * 24 * 60 * 60);
          cacheUpdated = true;
          
          logger.debug('Redis cache updated with permanent URL', {
            storyId,
            pageIndex,
            stage: 'cache_updated',
          });
        }
      } catch (cacheError) {
        // Cache update is optional - don't fail the upload
        logger.warn('Failed to update Redis cache with permanent URL', {
          storyId,
          pageIndex,
          error: cacheError instanceof Error ? cacheError.message : 'Unknown error',
        });
      }
    }

    return {
      success: true,
      finalUrl: permanentUrl,
      wasUploaded: true,
      cacheUpdated,
    };
  } catch (error) {
    // Log but don't fail - original URL still works (temporarily)
    logger.warn('Failed to upload image to permanent storage, using original URL', {
      storyId,
      pageIndex,
      stage: 'upload_failed',
    });

    return {
      success: false,
      finalUrl: imageUrl, // Fall back to original URL
      wasUploaded: false,
      cacheUpdated: false,
      error: error instanceof Error ? error.message : 'Unknown upload error',
    };
  }
}

/**
 * Batch upload images to permanent storage
 * Processes uploads in parallel with configurable concurrency
 * 
 * @param uploads - Array of upload options
 * @param concurrency - Maximum concurrent uploads (default: 3)
 * @returns Array of upload results
 */
export async function batchUploadImages(
  uploads: ImageUploadOptions[],
  concurrency: number = 3
): Promise<ImageUploadResult[]> {
  const results: ImageUploadResult[] = [];
  
  // Process in batches for controlled concurrency
  for (let i = 0; i < uploads.length; i += concurrency) {
    const batch = uploads.slice(i, i + concurrency);
    const batchResults = await Promise.all(
      batch.map(options => uploadImageToPermanentStorage(options))
    );
    results.push(...batchResults);
  }
  
  return results;
}
