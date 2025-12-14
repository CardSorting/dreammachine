/**
 * Client-safe storage utilities
 * These utilities are safe to use in client components and don't import server-only code
 * @module services/shared/storage/clientUtils
 */

import { isReplicateUrl as isReplicateUrlOriginal, needsImageUpload } from '../../../utils/imageUtils';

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
