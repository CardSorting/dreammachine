/**
 * Validation utilities for story generation
 * Consolidates validation logic following DRY principles
 */

import type { StoryGenerationInput } from '../types';

/**
 * Minimum text length for story generation
 */
export const MIN_TEXT_LENGTH = 50;

/**
 * Validates story generation input
 */
export function validateStoryInput(input: StoryGenerationInput): {
  isValid: boolean;
  error?: string;
} {
  if (input.type === 'text') {
    if (!input.data || input.data.trim().length < MIN_TEXT_LENGTH) {
      return {
        isValid: false,
        error: `Text must be at least ${MIN_TEXT_LENGTH} characters long`,
      };
    }
  } else if (input.type === 'audio') {
    if (!input.file) {
      return {
        isValid: false,
        error: 'Audio file is required',
      };
    }
    if (!input.mimeType) {
      return {
        isValid: false,
        error: 'Audio MIME type is required',
      };
    }
    if (!input.data) {
      return {
        isValid: false,
        error: 'Audio data is required',
      };
    }
  }

  return { isValid: true };
}

/**
 * Checks if input is ready for submission
 * Note: For audio, this checks file and mimeType only (data is generated on submit)
 */
export function isInputReady(input: Partial<StoryGenerationInput>): boolean {
  if (input.type === 'text') {
    return !!(input.data && input.data.trim().length >= MIN_TEXT_LENGTH);
  } else if (input.type === 'audio') {
    // For audio, we only need file and mimeType at this stage
    // The base64 data will be generated during form submission
    return !!(input.file && input.mimeType);
  }
  return false;
}

/**
 * Checks if audio file is ready for submission
 * Separate utility for audio-specific validation before data conversion
 */
export function isAudioFileReady(file: File | null): boolean {
  return !!(file && file.type && file.type.startsWith('audio/'));
}
