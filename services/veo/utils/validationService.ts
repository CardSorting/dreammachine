/**
 * Centralized Validation Service
 * Consolidates all validation logic for video generation requests
 * Single source of truth for validation across actions, orchestrators, and hooks
 */

import {
  validatePrompt,
  validateImageData,
  validateVideoUri,
  validateAudioId,
  validateStoryId,
  validateReferenceImages,
  validateVeoVideoConfig,
  validateVeoVideoExtensionConfig,
  validateOperationName,
} from '@/lib/veo/actions/validation';
import type { GenerationRequest } from '../orchestration/types';
import type { VeoVideoConfig, VeoReferenceImage, VeoVideoExtensionConfig } from '../types';

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validate a generation request
 */
export function validateGenerationRequest(request: GenerationRequest): ValidationResult {
  const errors: string[] = [];

  try {
    // Validate prompt
    validatePrompt(request.prompt);
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'Invalid prompt');
  }

  // Type-specific validation
  switch (request.type) {
    case 'image-to-video':
      try {
        validateImageData(request.imageData);
      } catch (error) {
        errors.push(error instanceof Error ? error.message : 'Invalid image data');
      }
      break;

    case 'reference-images':
      try {
        validateReferenceImages(request.referenceImages);
        if (request.referenceImages.length === 0 || request.referenceImages.length > 3) {
          errors.push('Reference images must be between 1 and 3');
        }
      } catch (error) {
        errors.push(error instanceof Error ? error.message : 'Invalid reference images');
      }
      break;

    case 'transition':
      try {
        validateImageData(request.startImageData);
        if (request.endImageData) {
          validateImageData(request.endImageData);
        }
      } catch (error) {
        errors.push(error instanceof Error ? error.message : 'Invalid transition image data');
      }
      break;

    case 'extension':
      try {
        validateVideoUri(request.videoUri);
        if (!request.extensionConfig) {
          errors.push('Extension config is required for extension requests');
        }
      } catch (error) {
        errors.push(error instanceof Error ? error.message : 'Invalid video URI');
      }
      break;

    case 'key-moment':
      if (request.imageData) {
        try {
          validateImageData(request.imageData);
        } catch (error) {
          errors.push(error instanceof Error ? error.message : 'Invalid image data');
        }
      }
      break;

    case 'text-to-video':
      // No additional validation needed beyond prompt
      break;
  }

  // Validate config if provided
  if (request.config) {
    try {
      validateVeoVideoConfig(request.config);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Invalid video config');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate and throw if invalid (for use in orchestrators)
 */
export function validateGenerationRequestOrThrow(request: GenerationRequest): void {
  const result = validateGenerationRequest(request);
  if (!result.valid) {
    throw new Error(`Validation failed: ${result.errors.join(', ')}`);
  }
}

/**
 * Validate video config
 */
export function validateVideoConfig(config: unknown): asserts config is VeoVideoConfig {
  validateVeoVideoConfig(config);
}

/**
 * Validate extension config
 */
export function validateExtensionConfig(config: unknown): asserts config is VeoVideoExtensionConfig {
  validateVeoVideoExtensionConfig(config);
}

/**
 * Validate reference images array
 */
export function validateReferenceImagesArray(
  images: unknown
): asserts images is VeoReferenceImage[] {
  validateReferenceImages(images);
  if (!Array.isArray(images) || images.length === 0 || images.length > 3) {
    throw new Error('Reference images must be between 1 and 3');
  }
}

/**
 * Validate story ID (re-export for convenience)
 */
export { validateStoryId } from '@/lib/veo/actions/validation';

/**
 * Validate audio ID (re-export for convenience)
 */
export { validateAudioId } from '@/lib/veo/actions/validation';

/**
 * Validate video URI (re-export for convenience)
 */
export { validateVideoUri } from '@/lib/veo/actions/validation';

/**
 * Validate operation name (re-export for convenience)
 */
export { validateOperationName } from '@/lib/veo/actions/validation';

/**
 * Validate prompt (re-export for convenience)
 */
export { validatePrompt } from '@/lib/veo/actions/validation';

/**
 * Validate image data (re-export for convenience)
 */
export { validateImageData } from '@/lib/veo/actions/validation';
