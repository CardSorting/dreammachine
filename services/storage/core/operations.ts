/**
 * Core Storage Operations
 * Low-level storage operations with observability
 * 
 * @module services/storage/core/operations
 */

import type { StoragePath, UploadResult, DeleteResult, FileMetadata } from './types';
import { UploadError, DownloadError, DeleteError, FileNotFoundError } from './errors';
import { withRetry, withTiming } from './resilience';
import { validateImageFile, validateAudioFile, getExtensionFromContentType } from './validation';
import { CACHE_CONTROL } from './config';
import { createLogger } from '@/services/shared/logging/ImageGenerationLogger';
import { uploadToB2, deleteFromB2, deleteMultipleFromB2, fileExistsInB2, listFilesInB2, getB2FileUrl } from './backblaze-client';

const logger = createLogger('StorageOperations');

/**
 * Upload options for core upload operation
 */
export interface CoreUploadOptions {
  /** Content type of the file */
  readonly contentType: string;
  /** Cache control header */
  readonly cacheControl?: string;
  /** Whether to overwrite existing file */
  readonly upsert?: boolean;
  /** Enable retry on failure */
  readonly enableRetry?: boolean;
}

/**
 * Core upload operation
 * Handles the actual Backblaze B2 storage upload with retry and logging
 * 
 * @param storagePath - Storage path components
 * @param data - File data (Blob, File, or Buffer)
 * @param options - Upload options
 * @returns Upload result
 */
export async function uploadToStorage(
  storagePath: StoragePath,
  data: Blob | File | Buffer,
  options: CoreUploadOptions
): Promise<UploadResult> {
  const startTime = Date.now();
  const size = data instanceof Blob ? data.size : data.length;
  
  logger.info('Starting upload', {
    bucket: storagePath.bucket,
    path: storagePath.path,
    size,
    contentType: options.contentType,
  });

  const uploadOperation = async () => {
    try {
      // Convert File to Blob if needed
      let blobData: Blob | Buffer;
      if (data instanceof File) {
        blobData = await data.arrayBuffer().then(buf => new Blob([buf], { type: data.type }));
      } else {
        blobData = data;
      }

      // Upload to Backblaze B2
      const publicUrl = await uploadToB2(
        storagePath.bucket,
        storagePath.path,
        blobData,
        {
          contentType: options.contentType,
          cacheControl: options.cacheControl || CACHE_CONTROL.STANDARD,
        }
      );

      return publicUrl;
    } catch (error: any) {
      throw new UploadError(
        `Failed to upload: ${error.message || String(error)}`,
        error.statusCode || error.$metadata?.httpStatusCode || 500
      );
    }
  };

  try {
    const publicUrl = options.enableRetry !== false
      ? (await withRetry(uploadOperation)).result
      : await uploadOperation();

    const duration = Date.now() - startTime;

    logger.info('Upload completed', {
      bucket: storagePath.bucket,
      path: storagePath.path,
      duration,
    });

    return {
      success: true,
      publicUrl,
      storagePath: storagePath.path,
      size,
      contentType: options.contentType,
      duration,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error('Upload failed', error, {
      bucket: storagePath.bucket,
      path: storagePath.path,
      duration,
    });
    throw error;
  }
}

/**
 * Download file from URL
 * Fetches content from external URL for re-upload to storage
 * 
 * @param url - Source URL to download from
 * @returns Downloaded blob with content type
 */
export async function downloadFromUrl(
  url: string
): Promise<{ blob: Blob; contentType: string; size: number }> {
  logger.info('Downloading from URL', { url: url.substring(0, 60) + '...' });

  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new DownloadError(url, response.status);
    }

    const arrayBuffer = await response.arrayBuffer();
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const blob = new Blob([arrayBuffer], { type: contentType });

    logger.info('Download completed', {
      size: blob.size,
      contentType,
    });

    return {
      blob,
      contentType,
      size: blob.size,
    };
  } catch (error) {
    if (error instanceof DownloadError) {
      throw error;
    }
    throw new DownloadError(url, 500, error instanceof Error ? error : undefined);
  }
}

/**
 * Convert base64 to Blob
 * 
 * @param base64Data - Base64 encoded data
 * @param contentType - Content type for the blob
 * @returns Blob instance
 */
export function base64ToBlob(base64Data: string, contentType: string = 'image/png'): Blob {
  // Remove data URL prefix if present
  const base64 = base64Data.replace(/^data:image\/\w+;base64,/, '');

  // Use Buffer in Node.js environment
  let byteArray: Uint8Array;
  if (typeof Buffer !== 'undefined') {
    byteArray = new Uint8Array(Buffer.from(base64, 'base64'));
  } else {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    byteArray = new Uint8Array(byteNumbers);
  }

  return new Blob([byteArray], { type: contentType });
}

/**
 * Delete files from storage
 * 
 * @param bucket - Bucket folder name
 * @param paths - Array of file paths to delete
 * @returns Delete result
 */
export async function deleteFromStorage(
  bucket: string,
  paths: string[]
): Promise<DeleteResult> {
  if (paths.length === 0) {
    return {
      success: true,
      filesDeleted: 0,
      deletedPaths: [],
    };
  }

  logger.info('Deleting files', {
    bucket,
    count: paths.length,
  });

  try {
    if (paths.length === 1) {
      await deleteFromB2(bucket, paths[0]);
    } else {
      await deleteMultipleFromB2(bucket, paths);
    }

    logger.info('Delete completed', {
      bucket,
      filesDeleted: paths.length,
    });

    return {
      success: true,
      filesDeleted: paths.length,
      deletedPaths: paths,
    };
  } catch (error: any) {
    logger.error('Delete failed', error, { bucket, paths });
    throw new DeleteError(
      `Failed to delete files: ${error.message || String(error)}`,
      error.statusCode || error.$metadata?.httpStatusCode || 500
    );
  }
}

/**
 * List files in a directory
 * 
 * @param bucket - Bucket folder name
 * @param directory - Directory path
 * @param options - List options
 * @returns Array of file metadata
 */
export async function listFiles(
  bucket: string,
  directory: string,
  options: { limit?: number; search?: string } = {}
): Promise<FileMetadata[]> {
  const { limit = 100, search } = options;

  try {
    const files = await listFilesInB2(bucket, directory, { limit });

    // Filter by search term if provided
    let filteredFiles = files;
    if (search) {
      filteredFiles = files.filter(f => f.key.includes(search));
    }

    // Extract filename from full key
    return filteredFiles.map(file => {
      const keyParts = file.key.split('/');
      const filename = keyParts[keyParts.length - 1];
      
      return {
        name: filename,
        size: file.size,
        contentType: 'application/octet-stream', // Backblaze doesn't provide this in list
        createdAt: file.lastModified.toISOString(),
        updatedAt: file.lastModified.toISOString(),
      };
    });
  } catch (error: any) {
    // Directory doesn't exist is not an error - return empty array
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
      return [];
    }
    throw new Error(`Failed to list files: ${error.message || String(error)}`);
  }
}

/**
 * Check if a file exists
 * 
 * @param storagePath - Storage path components
 * @returns Boolean indicating if file exists
 */
export async function fileExists(
  storagePath: StoragePath
): Promise<boolean> {
  return fileExistsInB2(storagePath.bucket, storagePath.path);
}

/**
 * Get public URL for a file
 * Does not verify file existence
 * 
 * @param storagePath - Storage path components
 * @returns Public URL
 */
export function getPublicUrl(
  storagePath: StoragePath
): string {
  return getB2FileUrl(storagePath.bucket, storagePath.path);
}

/**
 * Get public URL if file exists
 * 
 * @param storagePath - Storage path components
 * @returns Public URL or null if file doesn't exist
 */
export async function getPublicUrlIfExists(
  storagePath: StoragePath
): Promise<string | null> {
  const exists = await fileExists(storagePath);
  
  if (!exists) {
    return null;
  }

  return getPublicUrl(storagePath);
}
