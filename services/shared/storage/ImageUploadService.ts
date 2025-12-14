/**
 * Image Upload Service
 * Consolidated utility for uploading generated images to permanent storage
 * Extracts common upload logic from orchestrators for DRY compliance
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
 * Gracefully handles failures by returning the original URL
 * 
 * @param options - Upload options
 * @returns Upload result with final URL
 */
export async function uploadImageToPermanentStorage(
  options: ImageUploadOptions
): Promise<ImageUploadResult> {
  const { storyId, pageIndex, userId, imageUrl } = options;
  const logger = loggers.storage;

  // Skip upload if not a Replicate URL
  if (!needsPermanentStorage(imageUrl)) {
    return {
      success: true,
      finalUrl: imageUrl,
      wasUploaded: false,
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

    return {
      success: true,
      finalUrl: permanentUrl,
      wasUploaded: true,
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
