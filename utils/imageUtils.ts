/**
 * Image Data Utilities
 * 
 * Centralized utilities for handling image data in various formats:
 * - Base64 encoded images (data URIs)
 * - Storage URLs (HTTP/HTTPS)
 * - Validation and type checking
 * - Format conversion
 * 
 * Follows DRY principles and industry best practices for image handling.
 * 
 * @module utils/imageUtils
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/HTTP/Basics_of_HTTP/Data_URIs | Data URIs}
 * @see {@link https://en.wikipedia.org/wiki/Base64 | Base64 Encoding}
 */

/**
 * Image data format types
 * 
 * - `url`: HTTP/HTTPS URL pointing to an image resource
 * - `base64`: Base64-encoded image string (without data URI prefix)
 * - `data-uri`: Base64-encoded image with data URI prefix (data:image/...;base64,...)
 * - `unknown`: Unrecognized format
 */
export type ImageDataFormat = 'url' | 'base64' | 'data-uri' | 'unknown';

/**
 * Type guard to check if a value is a valid image data format
 */
export function isImageDataFormat(value: string): value is ImageDataFormat {
  return ['url', 'base64', 'data-uri', 'unknown'].includes(value);
}

/**
 * Image data validation result
 * 
 * @property isValid - Whether the image data is in a valid format
 * @property format - The detected format of the image data
 * @property error - Error message if validation failed
 */
export interface ImageDataValidation {
  isValid: boolean;
  format: ImageDataFormat;
  error?: string;
}

/**
 * Type guard to check if image data is a URL
 * 
 * @param imageData - Image data to check
 * @returns Type predicate indicating if imageData is a string URL
 */
export function isImageUrlType(imageData: unknown): imageData is string {
  return typeof imageData === 'string' && isImageUrl(imageData);
}

/**
 * Type guard to check if image data is base64
 * 
 * @param imageData - Image data to check
 * @returns Type predicate indicating if imageData is a string base64
 */
export function isBase64ImageType(imageData: unknown): imageData is string {
  return typeof imageData === 'string' && isBase64Image(imageData);
}

/**
 * Supported image MIME types
 */
export const SUPPORTED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
] as const;

export type SupportedImageType = typeof SUPPORTED_IMAGE_TYPES[number];

/**
 * Regular expression for base64 data URI format
 * Matches: data:image/{type};base64,{base64data}
 */
const BASE64_DATA_URI_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,/i;

/**
 * Regular expression for HTTP/HTTPS URLs
 */
const URL_REGEX = /^https?:\/\//i;

/**
 * Regular expression for base64 string (without data URI prefix)
 */
const BASE64_STRING_REGEX = /^[A-Za-z0-9+/=]+$/;

/**
 * Determines the format of image data
 * 
 * @param imageData - Image data string (URL, base64, or data URI)
 * @returns The format of the image data
 * 
 * @example
 * ```ts
 * getImageDataFormat('https://example.com/image.png') // 'url'
 * getImageDataFormat('data:image/png;base64,iVBORw0...') // 'data-uri'
 * getImageDataFormat('iVBORw0KGgoAAAANS...') // 'base64'
 * ```
 */
export function getImageDataFormat(imageData: string | null | undefined): ImageDataFormat {
  if (!imageData || typeof imageData !== 'string') {
    return 'unknown';
  }

  const trimmed = imageData.trim();
  
  if (URL_REGEX.test(trimmed)) {
    return 'url';
  }
  
  if (BASE64_DATA_URI_REGEX.test(trimmed)) {
    return 'data-uri';
  }
  
  if (BASE64_STRING_REGEX.test(trimmed) && trimmed.length > 100) {
    // Heuristic: base64 strings are typically long
    return 'base64';
  }
  
  return 'unknown';
}

/**
 * Checks if image data is a URL (HTTP or HTTPS)
 * 
 * @param imageData - Image data to check
 * @returns True if the image data is a URL
 * 
 * @example
 * ```ts
 * isImageUrl('https://example.com/image.png') // true
 * isImageUrl('data:image/png;base64,...') // false
 * ```
 */
export function isImageUrl(imageData: string | null | undefined): boolean {
  return getImageDataFormat(imageData) === 'url';
}

/**
 * Checks if image data is base64 (with or without data URI prefix)
 * 
 * @param imageData - Image data to check
 * @returns True if the image data is base64
 * 
 * @example
 * ```ts
 * isBase64Image('data:image/png;base64,iVBORw0...') // true
 * isBase64Image('iVBORw0KGgoAAAANS...') // true
 * isBase64Image('https://example.com/image.png') // false
 * ```
 */
export function isBase64Image(imageData: string | null | undefined): boolean {
  const format = getImageDataFormat(imageData);
  return format === 'base64' || format === 'data-uri';
}

/**
 * Check if a URL is a Replicate delivery URL that should be uploaded to Supabase
 * Replicate URLs are temporary and should be uploaded to permanent storage
 * 
 * @param url - URL to check (must be a non-empty string)
 * @returns True if the URL is a Replicate delivery URL
 */
export function isReplicateUrl(url: string | null | undefined): url is string {
  if (!url || typeof url !== 'string') {
    return false;
  }
  return url.includes('replicate.delivery') || url.includes('replicate.com');
}

/**
 * Validates that a URL is a valid HTTP/HTTPS URL
 * 
 * @param url - URL to validate
 * @returns Validation result with isValid flag and optional error message
 */
export function validateImageUrl(url: string | null | undefined): {
  isValid: boolean;
  error?: string;
} {
  if (!url || typeof url !== 'string') {
    return {
      isValid: false,
      error: 'URL is required and must be a string',
    };
  }

  const trimmed = url.trim();
  if (trimmed === '') {
    return {
      isValid: false,
      error: 'URL cannot be empty',
    };
  }

  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return {
      isValid: false,
      error: 'URL must start with http:// or https://',
    };
  }

  // Basic URL format validation
  try {
    new URL(trimmed);
    return { isValid: true };
  } catch {
    return {
      isValid: false,
      error: 'URL has invalid format',
    };
  }
}

/**
 * Checks if image data needs to be uploaded to storage
 * Returns true for:
 * - Base64 data (needs upload)
 * - Replicate URLs (should be uploaded to Supabase for permanence)
 * Returns false for:
 * - Supabase storage URLs (already uploaded)
 * - Other permanent URLs
 * 
 * @param imageData - Image data to check
 * @returns True if the image needs to be uploaded
 * 
 * @example
 * ```ts
 * needsImageUpload('data:image/png;base64,...') // true
 * needsImageUpload('https://replicate.delivery/...') // true (Replicate URL)
 * needsImageUpload('https://[project].supabase.co/storage/...') // false (already in Supabase)
 * needsImageUpload('https://example.com/image.png') // false (external URL)
 * needsImageUpload(null) // false
 * ```
 */
export function needsImageUpload(imageData: string | null | undefined): boolean {
  if (!imageData) {
    return false;
  }
  
  // Base64 data always needs upload
  if (!isImageUrl(imageData)) {
    return true;
  }
  
  // Replicate URLs should be uploaded to Supabase for permanence
  if (isReplicateUrl(imageData)) {
    return true;
  }
  
  // Already a permanent URL (Supabase or other), no upload needed
  return false;
}

/**
 * Gets the proper image source for use in img tags
 * Handles both URLs and base64 data URIs
 * 
 * @param imageData - Image data (URL or base64)
 * @param defaultMimeType - Default MIME type for base64 (default: 'image/png')
 * @returns Properly formatted image source
 * 
 * @example
 * ```ts
 * getImageSource('https://example.com/image.png') // 'https://example.com/image.png'
 * getImageSource('iVBORw0KGgoAAAANS...') // 'data:image/png;base64,iVBORw0KGgoAAAANS...'
 * ```
 */
export function getImageSource(
  imageData: string | null | undefined,
  defaultMimeType: SupportedImageType = 'image/png'
): string {
  if (!imageData) {
    return '';
  }

  const format = getImageDataFormat(imageData);
  
  switch (format) {
    case 'url':
      // Already a URL, return as-is
      return imageData;
    
    case 'data-uri':
      // Already a data URI, return as-is
      return imageData;
    
    case 'base64':
      // Base64 string without prefix, add data URI prefix
      return `data:${defaultMimeType};base64,${imageData}`;
    
    default:
      // Unknown format, try to use as-is (might be a malformed URL)
      return imageData;
  }
}

/**
 * Validates image data format
 * 
 * @param imageData - Image data to validate
 * @returns Validation result with format information
 * 
 * @example
 * ```ts
 * validateImageData('https://example.com/image.png')
 * // { isValid: true, format: 'url' }
 * 
 * validateImageData('invalid')
 * // { isValid: false, format: 'unknown', error: 'Invalid image data format' }
 * ```
 */
export function validateImageData(imageData: string | null | undefined): ImageDataValidation {
  if (!imageData || typeof imageData !== 'string') {
    return {
      isValid: false,
      format: 'unknown',
      error: 'Image data is required',
    };
  }

  const format = getImageDataFormat(imageData);
  
  if (format === 'unknown') {
    return {
      isValid: false,
      format: 'unknown',
      error: 'Invalid image data format. Expected URL or base64 encoded image.',
    };
  }

  return {
    isValid: true,
    format,
  };
}

/**
 * Extracts base64 data from a data URI
 * 
 * @param dataUri - Data URI string
 * @returns Base64 string without prefix, or original string if not a data URI
 * 
 * @example
 * ```ts
 * extractBase64FromDataUri('data:image/png;base64,iVBORw0...')
 * // 'iVBORw0...'
 * ```
 */
export function extractBase64FromDataUri(dataUri: string): string {
  if (BASE64_DATA_URI_REGEX.test(dataUri)) {
    // Remove data URI prefix
    return dataUri.replace(BASE64_DATA_URI_REGEX, '');
  }
  return dataUri;
}

/**
 * Normalizes image data to a consistent format
 * Converts data URIs to plain base64 for storage
 * 
 * @param imageData - Image data in any format
 * @returns Normalized base64 string (without data URI prefix)
 * 
 * @example
 * ```ts
 * normalizeImageData('data:image/png;base64,iVBORw0...')
 * // 'iVBORw0...'
 * 
 * normalizeImageData('iVBORw0...')
 * // 'iVBORw0...'
 * ```
 */
export function normalizeImageData(imageData: string | null | undefined): string | null {
  if (!imageData) {
    return null;
  }

  // If it's a URL, return as-is (don't normalize URLs)
  if (isImageUrl(imageData)) {
    return imageData;
  }

  // Extract base64 from data URI if needed
  return extractBase64FromDataUri(imageData);
}
