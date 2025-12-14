/**
 * Storage Module Configuration
 * Centralized configuration for all storage operations
 * 
 * @module services/storage/core/config
 */

import { backblazeConfig } from './backblaze-config';

/**
 * File size limits in bytes
 */
export const FILE_SIZE_LIMITS = {
  /** Maximum audio file size: 50MB */
  AUDIO: 50 * 1024 * 1024,
  /** Maximum image file size: 50MB (increased to support large dimension generated images up to 4096x4096) */
  IMAGE: 50 * 1024 * 1024,
  /** Maximum video file size: 500MB */
  VIDEO: 500 * 1024 * 1024,
} as const;

/**
 * Allowed MIME types by file category
 */
export const ALLOWED_MIME_TYPES = {
  AUDIO: [
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/ogg',
    'audio/webm',
  ] as const,
  IMAGE: [
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
  ] as const,
  VIDEO: [
    'video/mp4',
    'video/webm',
    'video/quicktime',
  ] as const,
} as const;

/**
 * Cache control headers
 */
export const CACHE_CONTROL = {
  /** Long-term cache for rarely changing files (1 year) */
  IMMUTABLE: '31536000',
  /** Standard cache for images (1 hour) */
  STANDARD: '3600',
  /** Short cache for frequently updated files (5 minutes) */
  SHORT: '300',
  /** No cache for dynamic content */
  NONE: '0',
} as const;

/**
 * Retry configuration for resilient operations
 */
export const RETRY_CONFIG = {
  /** Maximum number of retry attempts */
  maxRetries: 3,
  /** Base delay between retries in milliseconds */
  baseDelay: 1000,
  /** Maximum delay between retries in milliseconds */
  maxDelay: 10000,
  /** Multiplier for exponential backoff */
  backoffMultiplier: 2,
  /** HTTP status codes that warrant a retry */
  retryableStatusCodes: [408, 429, 500, 502, 503, 504] as const,
} as const;

/**
 * Common audio file extensions in order of preference
 */
export const AUDIO_EXTENSIONS = ['mp3', 'wav', 'ogg', 'webm', 'mpeg'] as const;

/**
 * Common image file extensions in order of preference
 */
export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'] as const;

/**
 * Storage bucket folder names - re-exported for convenience
 * These are folder prefixes within the single Backblaze B2 bucket
 */
export const STORAGE_BUCKETS = {
  AUDIO: backblazeConfig.storage.audio,
  IMAGES: backblazeConfig.storage.images,
  VIDEOS: backblazeConfig.storage.videos,
  AVATARS: backblazeConfig.storage.avatars,
} as const;

/**
 * File type to bucket mapping
 */
export const FILE_TYPE_TO_BUCKET = {
  audio: STORAGE_BUCKETS.AUDIO,
  image: STORAGE_BUCKETS.IMAGES,
  video: STORAGE_BUCKETS.VIDEOS,
  avatar: STORAGE_BUCKETS.AVATARS,
} as const;

export type FileType = keyof typeof FILE_TYPE_TO_BUCKET;
export type BucketName = typeof STORAGE_BUCKETS[keyof typeof STORAGE_BUCKETS];
