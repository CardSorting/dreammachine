/**
 * Storage Validation Utilities
 * Input validation for storage operations
 * 
 * @module services/storage/core/validation
 */

import {
  FILE_SIZE_LIMITS,
  ALLOWED_MIME_TYPES,
} from './config';
import {
  StorageValidationError,
  FileSizeExceededError,
  InvalidFileTypeError,
} from './errors';

/**
 * Validation result
 */
export interface ValidationResult {
  readonly valid: boolean;
  readonly error?: string;
}

/**
 * Validate required string parameters
 */
export function validateRequiredParams(
  params: Record<string, unknown>,
  requiredFields: readonly string[]
): void {
  const missing: string[] = [];
  
  for (const field of requiredFields) {
    const value = params[field];
    if (value === undefined || value === null || value === '') {
      missing.push(field);
    }
  }
  
  if (missing.length > 0) {
    throw new StorageValidationError(
      `Missing required parameters: ${missing.join(', ')}`,
      missing[0],
      undefined
    );
  }
}

/**
 * Validate audio file
 */
export function validateAudioFile(
  size: number,
  contentType: string
): void {
  if (size > FILE_SIZE_LIMITS.AUDIO) {
    throw new FileSizeExceededError(FILE_SIZE_LIMITS.AUDIO, size, 'Audio file');
  }
  
  if (!ALLOWED_MIME_TYPES.AUDIO.includes(contentType as any)) {
    throw new InvalidFileTypeError(ALLOWED_MIME_TYPES.AUDIO, contentType);
  }
}

/**
 * Validate image file
 */
export function validateImageFile(
  size: number,
  contentType: string
): void {
  if (size > FILE_SIZE_LIMITS.IMAGE) {
    throw new FileSizeExceededError(FILE_SIZE_LIMITS.IMAGE, size, 'Image file');
  }
  
  if (!ALLOWED_MIME_TYPES.IMAGE.includes(contentType as any)) {
    throw new InvalidFileTypeError(ALLOWED_MIME_TYPES.IMAGE, contentType);
  }
}

/**
 * Validate video file
 */
export function validateVideoFile(
  size: number,
  contentType: string
): void {
  if (size > FILE_SIZE_LIMITS.VIDEO) {
    throw new FileSizeExceededError(FILE_SIZE_LIMITS.VIDEO, size, 'Video file');
  }
  
  if (!ALLOWED_MIME_TYPES.VIDEO.includes(contentType as any)) {
    throw new InvalidFileTypeError(ALLOWED_MIME_TYPES.VIDEO, contentType);
  }
}

/**
 * Validate URL format
 */
export function validateUrl(url: string, fieldName: string = 'url'): void {
  if (!url) {
    throw new StorageValidationError('URL is required', fieldName, url);
  }
  
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    throw new StorageValidationError(
      'Invalid URL format. Must start with http:// or https://',
      fieldName,
      url
    );
  }
  
  try {
    new URL(url);
  } catch {
    throw new StorageValidationError('Invalid URL format', fieldName, url);
  }
}

/**
 * Validate base64 string
 */
export function validateBase64(data: string, fieldName: string = 'base64Data'): string {
  if (!data) {
    throw new StorageValidationError('Base64 data is required', fieldName, undefined);
  }
  
  // Remove data URL prefix if present
  const base64 = data.replace(/^data:image\/\w+;base64,/, '');
  
  // Basic validation - check if string contains only valid base64 characters
  const base64Regex = /^[A-Za-z0-9+/=]+$/;
  if (!base64Regex.test(base64)) {
    throw new StorageValidationError('Invalid base64 format', fieldName, undefined);
  }
  
  return base64;
}

/**
 * Validate user ID format (UUID)
 */
export function validateUserId(userId: string): void {
  if (!userId) {
    throw new StorageValidationError('User ID is required', 'userId', userId);
  }
  
  // UUID v4 format validation
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(userId)) {
    throw new StorageValidationError('Invalid user ID format', 'userId', userId);
  }
}

/**
 * Validate story ID format
 */
export function validateStoryId(storyId: string): void {
  if (!storyId) {
    throw new StorageValidationError('Story ID is required', 'storyId', storyId);
  }
  
  // Allow UUIDs or any non-empty string for flexibility
  if (storyId.length < 1 || storyId.length > 255) {
    throw new StorageValidationError(
      'Story ID must be between 1 and 255 characters',
      'storyId',
      storyId
    );
  }
}

/**
 * Get file extension from content type
 */
export function getExtensionFromContentType(contentType: string): string {
  const typeMap: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/wav': 'wav',
    'audio/ogg': 'ogg',
    'audio/webm': 'webm',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
  };
  
  return typeMap[contentType] || contentType.split('/')[1] || 'bin';
}

/**
 * Get content type from file extension
 */
export function getContentTypeFromExtension(extension: string): string {
  const extMap: Record<string, string> = {
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'webp': 'image/webp',
    'mp3': 'audio/mpeg',
    'wav': 'audio/wav',
    'ogg': 'audio/ogg',
    'webm': 'audio/webm',
    'mp4': 'video/mp4',
    'mov': 'video/quicktime',
  };
  
  const ext = extension.toLowerCase().replace('.', '');
  return extMap[ext] || 'application/octet-stream';
}
