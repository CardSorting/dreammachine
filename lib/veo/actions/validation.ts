/**
 * Common validation utilities for Veo actions
 * Uses Zod schemas for runtime type validation
 */

import { z } from 'zod';
import {
  promptSchema,
  imageDataSchema,
  videoUriSchema,
  audioIdSchema,
  storyIdSchema,
  veoVideoConfigSchema,
  veoVideoExtensionConfigSchema,
  veoReferenceImagesSchema,
  operationNameSchema,
} from '../schemas/validationSchemas';
import { VeoValidationError } from '../errors';

/**
 * Validate prompt string
 */
export function validatePrompt(prompt: unknown): asserts prompt is string {
  try {
    promptSchema.parse(prompt);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new VeoValidationError(
        error.errors[0]?.message || 'Invalid prompt',
        'prompt',
        prompt,
        error
      );
    }
    throw error;
  }
}

/**
 * Validate image data string
 */
export function validateImageData(imageData: unknown): asserts imageData is string {
  try {
    imageDataSchema.parse(imageData);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new VeoValidationError(
        error.errors[0]?.message || 'Invalid image data',
        'imageData',
        imageData,
        error
      );
    }
    throw error;
  }
}

/**
 * Validate video URI
 */
export function validateVideoUri(videoUri: unknown): asserts videoUri is string {
  try {
    videoUriSchema.parse(videoUri);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new VeoValidationError(
        error.errors[0]?.message || 'Invalid video URI',
        'videoUri',
        videoUri,
        error
      );
    }
    throw error;
  }
}

/**
 * Validate audio ID
 */
export function validateAudioId(audioId: unknown): asserts audioId is string {
  try {
    audioIdSchema.parse(audioId);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new VeoValidationError(
        error.errors[0]?.message || 'Invalid audio ID',
        'audioId',
        audioId,
        error
      );
    }
    throw error;
  }
}

/**
 * Validate story ID
 */
export function validateStoryId(storyId: unknown): asserts storyId is string {
  try {
    storyIdSchema.parse(storyId);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new VeoValidationError(
        error.errors[0]?.message || 'Invalid story ID',
        'storyId',
        storyId,
        error
      );
    }
    throw error;
  }
}

/**
 * Validate reference images
 */
export function validateReferenceImages(
  referenceImages: unknown
): asserts referenceImages is Array<{ imageData: string; referenceType: string }> {
  try {
    veoReferenceImagesSchema.parse(referenceImages);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new VeoValidationError(
        error.errors[0]?.message || 'Invalid reference images',
        'referenceImages',
        referenceImages,
        error
      );
    }
    throw error;
  }
}

/**
 * Validate Veo video config
 */
export function validateVeoVideoConfig(config: unknown): asserts config is import('@/services/veo/types').VeoVideoConfig {
  try {
    veoVideoConfigSchema.parse(config);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new VeoValidationError(
        error.errors[0]?.message || 'Invalid video config',
        'config',
        config,
        error
      );
    }
    throw error;
  }
}

/**
 * Validate Veo video extension config
 */
export function validateVeoVideoExtensionConfig(
  config: unknown
): asserts config is import('@/services/veo/types').VeoVideoExtensionConfig {
  try {
    veoVideoExtensionConfigSchema.parse(config);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new VeoValidationError(
        error.errors[0]?.message || 'Invalid extension config',
        'extensionConfig',
        config,
        error
      );
    }
    throw error;
  }
}

/**
 * Validate operation name
 */
export function validateOperationName(operationName: unknown): asserts operationName is string {
  try {
    operationNameSchema.parse(operationName);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new VeoValidationError(
        error.errors[0]?.message || 'Invalid operation name',
        'operationName',
        operationName,
        error
      );
    }
    throw error;
  }
}
