/**
 * Upload Validator Service
 * Centralized validation logic for upload operations
 * 
 * @module services/shared/storage/upload/UploadValidator
 */

import type { IUploadValidator, ValidationResult, UploadOptions } from './interfaces';
import { validateImageUrl } from '../../../../utils/imageUtils';
import { needsPermanentStorage } from '../clientUtils';
import { loggers } from '../../logging';

const logger = loggers.storage;

/**
 * Upload Validator Implementation
 * Provides comprehensive validation for upload operations
 */
export class UploadValidator implements IUploadValidator {
  /**
   * Validate upload options
   */
  validateOptions(options: UploadOptions): ValidationResult {
    const { storyId, userId, pageIndex, imageUrl } = options;

    // Check required fields
    if (!storyId || typeof storyId !== 'string' || storyId.trim() === '') {
      return {
        isValid: false,
        error: 'Missing or invalid storyId',
      };
    }

    if (!userId || typeof userId !== 'string' || userId.trim() === '') {
      return {
        isValid: false,
        error: 'Missing or invalid userId',
      };
    }

    if (pageIndex === undefined || pageIndex === null || typeof pageIndex !== 'number' || pageIndex < 0) {
      return {
        isValid: false,
        error: 'Missing or invalid pageIndex',
      };
    }

    if (!imageUrl || typeof imageUrl !== 'string' || imageUrl.trim() === '') {
      return {
        isValid: false,
        error: 'Missing or invalid imageUrl',
      };
    }

    // Validate URL format
    const urlValidation = this.validateUrl(imageUrl);
    if (!urlValidation.isValid) {
      return urlValidation;
    }

    return { isValid: true };
  }

  /**
   * Validate image URL
   */
  validateUrl(url: string): ValidationResult {
    try {
      const validation = validateImageUrl(url);
      
      if (!validation.isValid) {
        logger.debug('URL validation failed', {
          error: validation.error,
          url: url.substring(0, 100),
        });
      }
      
      return {
        isValid: validation.isValid,
        error: validation.error,
      };
    } catch (error) {
      return {
        isValid: false,
        error: error instanceof Error ? error.message : 'Unknown validation error',
      };
    }
  }

  /**
   * Check if URL needs permanent storage
   */
  needsPermanentStorage(url: string): boolean {
    try {
      return needsPermanentStorage(url);
    } catch (error) {
      logger.warn('Failed to check if URL needs permanent storage', {
        error: error instanceof Error ? error.message : 'Unknown error',
        url: url.substring(0, 100),
      });
      // Default to true for safety - better to upload than lose the image
      return true;
    }
  }

  /**
   * Validate permanent URL format
   */
  validatePermanentUrl(url: string): ValidationResult {
    if (!url || typeof url !== 'string' || url.trim() === '') {
      return {
        isValid: false,
        error: 'Empty URL returned from upload',
      };
    }

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return {
        isValid: false,
        error: `Invalid URL format: ${url.substring(0, 100)}`,
      };
    }

    return { isValid: true };
  }
}
