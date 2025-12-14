/**
 * Core Storage Operations
 * Low-level storage operations with observability
 * 
 * @module services/storage/core/operations
 */

import type { StorageClient, StoragePath, UploadResult, DeleteResult, FileMetadata } from './types';
import { UploadError, DownloadError, DeleteError, FileNotFoundError } from './errors';
import { withRetry, withTiming } from './resilience';
import { validateImageFile, validateAudioFile, getExtensionFromContentType } from './validation';
import { CACHE_CONTROL } from './config';
import { createLogger } from '@/services/shared/logging';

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
 * Handles the actual Supabase storage upload with retry and logging
 * 
 * @param client - Supabase client
 * @param storagePath - Storage path components
 * @param data - File data (Blob, File, or Buffer)
 * @param options - Upload options
 * @returns Upload result
 */
export async function uploadToStorage(
  client: StorageClient,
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
    const { error: uploadError } = await client.storage
      .from(storagePath.bucket)
      .upload(storagePath.path, data, {
        cacheControl: options.cacheControl || CACHE_CONTROL.STANDARD,
        upsert: options.upsert ?? true,
        contentType: options.contentType,
      });

    if (uploadError) {
      throw new UploadError(
        `Failed to upload: ${uploadError.message}`,
        (uploadError as any).statusCode || 500
      );
    }

    // Get public URL
    const { data: { publicUrl } } = client.storage
      .from(storagePath.bucket)
      .getPublicUrl(storagePath.path);

    return publicUrl;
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
 * @param client - Supabase client
 * @param bucket - Bucket name
 * @param paths - Array of file paths to delete
 * @returns Delete result
 */
export async function deleteFromStorage(
  client: StorageClient,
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
    const { error } = await client.storage
      .from(bucket)
      .remove(paths);

    if (error) {
      throw new DeleteError(
        `Failed to delete files: ${error.message}`,
        (error as any).statusCode || 500
      );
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
  } catch (error) {
    logger.error('Delete failed', error, { bucket, paths });
    throw error;
  }
}

/**
 * List files in a directory
 * 
 * @param client - Supabase client
 * @param bucket - Bucket name
 * @param directory - Directory path
 * @param options - List options
 * @returns Array of file metadata
 */
export async function listFiles(
  client: StorageClient,
  bucket: string,
  directory: string,
  options: { limit?: number; search?: string } = {}
): Promise<FileMetadata[]> {
  const { limit = 100, search } = options;

  const { data, error } = await client.storage
    .from(bucket)
    .list(directory, { limit, search });

  if (error) {
    // Directory doesn't exist is not an error - return empty array
    if ((error as any).statusCode === 404 || error.message?.includes('not found')) {
      return [];
    }
    throw new Error(`Failed to list files: ${error.message}`);
  }

  return (data || []).map(file => ({
    name: file.name,
    size: file.metadata?.size || 0,
    contentType: file.metadata?.mimetype || 'application/octet-stream',
    createdAt: file.created_at || new Date().toISOString(),
    updatedAt: file.updated_at || file.created_at || new Date().toISOString(),
  }));
}

/**
 * Check if a file exists
 * 
 * @param client - Supabase client
 * @param storagePath - Storage path components
 * @returns Boolean indicating if file exists
 */
export async function fileExists(
  client: StorageClient,
  storagePath: StoragePath
): Promise<boolean> {
  const directory = storagePath.path.substring(0, storagePath.path.lastIndexOf('/'));
  const filename = storagePath.path.substring(storagePath.path.lastIndexOf('/') + 1);

  const files = await listFiles(client, storagePath.bucket, directory, {
    limit: 1,
    search: filename,
  });

  return files.some(f => f.name === filename);
}

/**
 * Get public URL for a file
 * Does not verify file existence
 * 
 * @param client - Supabase client
 * @param storagePath - Storage path components
 * @returns Public URL
 */
export function getPublicUrl(
  client: StorageClient,
  storagePath: StoragePath
): string {
  const { data: { publicUrl } } = client.storage
    .from(storagePath.bucket)
    .getPublicUrl(storagePath.path);

  return publicUrl;
}

/**
 * Get public URL if file exists
 * 
 * @param client - Supabase client
 * @param storagePath - Storage path components
 * @returns Public URL or null if file doesn't exist
 */
export async function getPublicUrlIfExists(
  client: StorageClient,
  storagePath: StoragePath
): Promise<string | null> {
  const exists = await fileExists(client, storagePath);
  
  if (!exists) {
    return null;
  }

  return getPublicUrl(client, storagePath);
}
