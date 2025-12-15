/**
 * Upload Utilities
 * Common utility functions for upload operations
 * 
 * @module services/shared/storage/upload/utils
 */

import type { UploadOptions, UploadResult } from './interfaces';
import { loggers } from '../../logging';

const logger = loggers.storage;

/**
 * Create page ID from page index
 */
export function createPageId(pageIndex: number): string {
  return `page-${pageIndex}`;
}

/**
 * Calculate upload duration
 */
export function calculateDuration(startTime: number): number {
  return Date.now() - startTime;
}

/**
 * Format upload result for logging
 */
export function formatUploadResult(result: UploadResult): string {
  const parts = [
    `success: ${result.success}`,
    `wasUploaded: ${result.wasUploaded}`,
    `cacheUpdated: ${result.cacheUpdated}`,
  ];

  if (result.duration) {
    parts.push(`duration: ${result.duration}ms`);
  }

  if (result.retryAttempts) {
    parts.push(`retries: ${result.retryAttempts}`);
  }

  if (result.completedStage) {
    parts.push(`stage: ${result.completedStage}`);
  }

  if (result.error) {
    parts.push(`error: ${result.error}`);
  }

  return parts.join(', ');
}

/**
 * Check if upload result indicates success
 */
export function isUploadSuccess(result: UploadResult): boolean {
  return result.success && !!result.finalUrl && result.finalUrl.startsWith('http');
}

/**
 * Check if upload was actually performed
 */
export function wasUploadPerformed(result: UploadResult): boolean {
  return result.success && result.wasUploaded;
}

/**
 * Extract error message from upload result
 */
export function extractErrorMessage(result: UploadResult): string | null {
  return result.error || null;
}

/**
 * Validate upload options (lightweight check)
 */
export function validateUploadOptions(options: Partial<UploadOptions>): {
  isValid: boolean;
  missingFields: string[];
} {
  const requiredFields: (keyof UploadOptions)[] = ['storyId', 'userId', 'pageIndex', 'imageUrl'];
  const missingFields: string[] = [];

  for (const field of requiredFields) {
    if (!options[field]) {
      missingFields.push(field);
    }
  }

  return {
    isValid: missingFields.length === 0,
    missingFields,
  };
}

/**
 * Create upload context for logging
 */
export function createUploadContext(options: UploadOptions): Record<string, unknown> {
  return {
    storyId: options.storyId,
    pageIndex: options.pageIndex,
    userId: options.userId,
    format: options.format || 'square',
    imageUrl: options.imageUrl.substring(0, 100),
  };
}

/**
 * Log upload result
 */
export function logUploadResult(result: UploadResult, context: Record<string, unknown>): void {
  if (result.success) {
    logger.info('Upload completed successfully', {
      ...context,
      wasUploaded: result.wasUploaded,
      cacheUpdated: result.cacheUpdated,
      duration: result.duration,
      finalUrl: result.finalUrl.substring(0, 100),
    });
  } else {
    logger.warn('Upload failed', {
      ...context,
      error: result.error,
      duration: result.duration,
      completedStage: result.completedStage,
    });
  }
}
