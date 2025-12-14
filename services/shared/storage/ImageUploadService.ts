/**
 * Image Upload Service
 * High-level API for uploading images to permanent storage
 * Delegates to UploadManager for actual implementation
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
import { createUploadManager, type UploadOptions as ManagerUploadOptions } from './upload';
import { logUploadResult } from './upload/utils';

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
 * Upload image from URL to permanent storage
 * High-level API that delegates to UploadManager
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

  const logger = loggers.storage;
  const context = {
    storyId: options.storyId,
    pageIndex: options.pageIndex,
    userId: options.userId,
    format: options.format || 'square',
    imageUrl: options.imageUrl.substring(0, 100),
  };

  try {
    // Create upload manager instance
    const uploadManager = createUploadManager();

    // Convert to manager options
    const managerOptions: ManagerUploadOptions = {
      storyId: options.storyId,
      pageIndex: options.pageIndex,
      userId: options.userId,
      imageUrl: options.imageUrl,
      format: options.format || 'square',
      imagePrompt: options.imagePrompt,
      skipIfPermanent: true, // Skip if already permanent
    };

    // Execute upload
    const result = await uploadManager.upload(managerOptions);

    // Convert to service result format
    const serviceResult: ImageUploadResult = {
      success: result.success,
      finalUrl: result.finalUrl,
      wasUploaded: result.wasUploaded,
      cacheUpdated: result.cacheUpdated,
      error: result.error,
    };

    // Log result
    logUploadResult(result, context);

    return serviceResult;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown upload error';
    
    logger.error('Upload service error', error, context);

    return {
      success: false,
      finalUrl: options.imageUrl || '',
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
