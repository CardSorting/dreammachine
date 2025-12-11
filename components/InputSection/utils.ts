/**
 * Utility functions for InputSection component
 */

import { FILE_SIZE_UNIT, FILE_SIZE_DECIMAL_PLACES } from './constants';

/**
 * Formats file size in MB with consistent decimal places
 */
export function formatFileSize(bytes: number): string {
  const sizeInMB = bytes / FILE_SIZE_UNIT.BYTES_PER_MB;
  return `${sizeInMB.toFixed(FILE_SIZE_DECIMAL_PLACES)} MB`;
}

/**
 * Checks if audio file is valid for upload
 */
export function isValidAudioFile(file: File | null): boolean {
  return !!(file && file.type && file.type.startsWith('audio/'));
}
