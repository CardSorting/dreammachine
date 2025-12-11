/**
 * Constants for word timing actions
 * Centralized configuration and error messages
 */

/**
 * Default language code for speech recognition
 */
export const DEFAULT_LANGUAGE_CODE = 'en-US' as const;

/**
 * Logging prefix for word timing operations
 */
export const LOG_PREFIX = '[WordTiming]' as const;

/**
 * Error messages
 */
export const ERROR_MESSAGES = {
  NO_WORD_TIMINGS_EXTRACTED: 'No word timings extracted. Audio may be empty or unsupported format. Deepgram API key may be missing.',
  NO_TRANSCRIPT_EXTRACTED: 'No transcript extracted. Audio may be empty or unsupported format. Deepgram API key may be missing.',
  INVALID_AUDIO_BLOB: 'Invalid audio blob: must be a non-empty Blob object.',
  INVALID_STORY: 'Invalid story: must have at least one page.',
  INVALID_PAGE: 'Invalid page: must have narration text.',
  INVALID_PAGE_DURATION: 'Invalid page duration: must be a positive number.',
  INVALID_AUDIO_DURATION: 'Invalid audio duration: must be a positive number.',
} as const;

/**
 * Validation constraints
 */
export const VALIDATION = {
  MIN_AUDIO_SIZE: 0, // Minimum audio blob size in bytes
  MIN_PAGE_DURATION: 0, // Minimum page duration in seconds
  MIN_AUDIO_DURATION: 0, // Minimum audio duration in seconds
} as const;
