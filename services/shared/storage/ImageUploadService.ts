/**
 * Image Upload Service
 * Consolidated utility for uploading generated images to permanent storage
 * Extracts common upload logic from orchestrators for DRY compliance
 * 
 * Key Features:
 * - Uploads temporary Replicate URLs to permanent Backblaze B2 storage
 * - Updates Redis cache with permanent URLs for future lookups
 * - Provides finality guarantee - once uploaded, image is permanently available
 * 
 * IMPORTANT: This module contains server-only functions (uploadImageToPermanentStorage, batchUploadImages)
 * that should NOT be exported from services/shared/index.ts to prevent client bundling.
 * These functions use dynamic imports to avoid static analysis of server-only dependencies.
 * 
 * @module services/shared/storage/ImageUploadService
 */

import { loggers } from '../logging';
// Import client-safe utility
import { needsPermanentStorage } from './clientUtils';
import { validateImageUrl } from '../../../utils/imageUtils';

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

// Client-safe utilities have been moved to ./clientUtils.ts
// to prevent Next.js from analyzing this server-only module for client builds

/**
 * Upload image from URL to permanent storage (Supabase)
 * Also updates Redis cache with the permanent URL for future lookups
 * Gracefully handles failures by returning the original URL
 * 
 * Performance optimization: By caching the permanent URL, future requests
 * will hit the cache instead of regenerating the image.
 * 
 * NOTE: This function is server-only and should not be called from client code.
 * It uses dynamic imports to prevent server-only code from being bundled in client builds.
 * 
 * @param options - Upload options
 * @returns Upload result with final URL
 */
export async function uploadImageToPermanentStorage(
  options: ImageUploadOptions
): Promise<ImageUploadResult> {
  // Server-only check - prevent this from being called on client
  if (typeof window !== 'undefined') {
    throw new Error(
      'uploadImageToPermanentStorage can only be called on the server. ' +
      'Use a server action or API route instead.'
    );
  }

  const { storyId, pageIndex, userId, imageUrl, format = 'square', imagePrompt } = options;
  const logger = loggers.storage;

  // Input validation
  if (!storyId || !userId || pageIndex === undefined || pageIndex === null) {
    const error = 'Missing required parameters: storyId, userId, or pageIndex';
    logger.error(error, { storyId, userId, pageIndex });
    return {
      success: false,
      finalUrl: imageUrl || '',
      wasUploaded: false,
      cacheUpdated: false,
      error,
    };
  }

  // Validate URL using utility function
  const urlValidation = validateImageUrl(imageUrl);
  if (!urlValidation.isValid) {
    logger.error('Invalid image URL', {
      storyId,
      pageIndex,
      error: urlValidation.error,
      imageUrl: imageUrl?.substring(0, 100),
    });
    return {
      success: false,
      finalUrl: imageUrl || '',
      wasUploaded: false,
      cacheUpdated: false,
      error: urlValidation.error || 'Invalid image URL',
    };
  }

  // Skip upload if not a Replicate URL (already permanent)
  if (!needsPermanentStorage(imageUrl)) {
    logger.debug('Skipping upload: URL is already permanent', {
      storyId,
      pageIndex,
      imageUrl: imageUrl.substring(0, 100),
    });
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

    // Dynamic import with server check to prevent static analysis from bundling server-only code
    // Using a function to construct the import path makes it truly dynamic and prevents static analysis
    const getStorageModule = () => import('../../storage/storyStorage');
    const storageModule = await getStorageModule();
    const { uploadImageFromUrl } = storageModule;
    
    const pageId = `page-${pageIndex}`;
    const permanentUrl = await uploadImageFromUrl(imageUrl, storyId, pageId, userId);

    // Validate the returned URL
    if (!permanentUrl || typeof permanentUrl !== 'string' || permanentUrl.trim() === '') {
      throw new Error('Upload succeeded but returned empty URL');
    }

    if (!permanentUrl.startsWith('http://') && !permanentUrl.startsWith('https://')) {
      throw new Error(`Upload succeeded but returned invalid URL format: ${permanentUrl.substring(0, 100)}`);
    }

    logger.info('Image uploaded successfully', {
      storyId,
      pageIndex,
      stage: 'upload_complete',
      permanentUrl: permanentUrl.substring(0, 100),
    });

    // Update Redis cache with permanent URL for future lookups
    let cacheUpdated = false;
    if (imagePrompt) {
      try {
        // Dynamic imports using functions to prevent static analysis
        const getCacheServiceModule = () => import('../../../lib/redis/services/ImageCacheService');
        const getCacheKeyGenModule = () => import('../../imageBufferService/CacheKeyGenerator');
        const { getImageCacheService } = await getCacheServiceModule();
        const { CacheKeyGenerator } = await getCacheKeyGenModule();
        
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
    // Log detailed error information for debugging
    const errorMessage = error instanceof Error ? error.message : 'Unknown upload error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    
    logger.warn('Failed to upload image to permanent storage, using original URL', {
      storyId,
      pageIndex,
      stage: 'upload_failed',
      error: errorMessage,
      errorStack,
      originalUrl: imageUrl.substring(0, 100),
      // Log if this is a Replicate URL that will expire
      isReplicateUrl: imageUrl.includes('replicate.delivery') || imageUrl.includes('replicate.com'),
    });

    // WARNING: Returning original URL means temporary Replicate URLs will be saved to database
    // These URLs will expire and images will break. Consider:
    // 1. Retrying the upload
    // 2. Using a background job to retry failed uploads
    // 3. Alerting when uploads fail
    return {
      success: false,
      finalUrl: imageUrl, // Fall back to original URL (may be temporary!)
      wasUploaded: false,
      cacheUpdated: false,
      error: errorMessage,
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
