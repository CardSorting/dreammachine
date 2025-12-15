/**
 * Storage Module Types
 * Type definitions for storage operations
 * 
 * @module services/storage/core/types
 */

// StorageClient type - no longer needed since we're using Backblaze B2 directly
// Kept for backward compatibility with existing code

/**
 * Storage operation context for logging and tracing
 */
export interface StorageContext {
  /** User ID performing the operation */
  readonly userId: string;
  /** Story ID (if applicable) */
  readonly storyId?: string;
  /** Page ID (if applicable) */
  readonly pageId?: string;
  /** Operation being performed */
  readonly operation: string;
  /** Correlation ID for tracing */
  readonly correlationId?: string;
}

/**
 * Upload options common to all file types
 */
export interface BaseUploadOptions {
  /** Whether to overwrite existing file */
  readonly upsert?: boolean;
  /** Cache control header */
  readonly cacheControl?: string;
  /** Content type override */
  readonly contentType?: string;
}

/**
 * Audio-specific upload options
 */
export interface AudioUploadOptions extends BaseUploadOptions {
  /** File extension override */
  readonly fileExtension?: string;
}

/**
 * Image-specific upload options
 */
export interface ImageUploadOptions extends BaseUploadOptions {
  /** Image format for filename */
  readonly format?: 'png' | 'jpg' | 'webp';
}

/**
 * Upload result with metadata
 */
export interface UploadResult {
  /** Whether the upload was successful */
  readonly success: boolean;
  /** Public URL of the uploaded file */
  readonly publicUrl: string;
  /** Storage path within the bucket */
  readonly storagePath: string;
  /** File size in bytes */
  readonly size: number;
  /** Content type of the uploaded file */
  readonly contentType: string;
  /** Upload duration in milliseconds */
  readonly duration: number;
}

/**
 * Delete result with metadata
 */
export interface DeleteResult {
  /** Whether the deletion was successful */
  readonly success: boolean;
  /** Number of files deleted */
  readonly filesDeleted: number;
  /** Storage paths that were deleted */
  readonly deletedPaths: readonly string[];
}

/**
 * File existence check result
 */
export interface FileExistsResult {
  /** Whether the file exists */
  readonly exists: boolean;
  /** Public URL if file exists */
  readonly publicUrl?: string;
  /** File metadata if available */
  readonly metadata?: FileMetadata;
}

/**
 * File metadata from storage
 */
export interface FileMetadata {
  readonly name: string;
  readonly size: number;
  readonly contentType: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Storage path components
 */
export interface StoragePath {
  /** Bucket name */
  readonly bucket: string;
  /** Path within the bucket (without bucket name prefix) */
  readonly path: string;
  /** Full path for display purposes */
  readonly fullPath: string;
}

/**
 * Storage client type alias for dependency injection
 * No longer used since we're using Backblaze B2 directly
 * Kept for backward compatibility
 */
export type StorageClient = any;

/**
 * Storage operation metrics
 */
export interface StorageMetrics {
  /** Operation name */
  readonly operation: string;
  /** Duration in milliseconds */
  readonly duration: number;
  /** File size in bytes */
  readonly size?: number;
  /** Whether operation succeeded */
  readonly success: boolean;
  /** Error message if failed */
  readonly error?: string;
}
