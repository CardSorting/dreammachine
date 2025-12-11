/**
 * Constants for the create page
 * Centralized configuration following best practices
 * 
 * All constants are exported from this single source of truth to follow DRY principles.
 */

/**
 * Polling interval for job status queries in milliseconds
 * @default 2000 (2 seconds)
 */
export const POLLING_INTERVAL_MS = 2000;

/**
 * Initial progress percentage when story generation starts
 * @default 10
 */
export const INITIAL_PROGRESS = 10;

/**
 * Complete progress percentage when story generation finishes
 * @default 100
 */
export const COMPLETE_PROGRESS = 100;

/**
 * Minimum text length required for story generation
 * Text inputs must be at least this many characters long
 * @default 50
 */
export const MIN_TEXT_LENGTH = 50;

/**
 * Loading messages displayed during story generation
 */
export const LOADING_MESSAGES = {
  AUDIO: 'Listening to your audio...',
  TEXT: 'Reading your essay...',
  INITIALIZING: 'Initializing...',
} as const;

/**
 * Error messages for story generation failures
 * All error messages are centralized here for consistency
 */
export const ERROR_MESSAGES = {
  AUDIO_TYPE_MISSING: 'Audio type missing',
  FAILED_TO_ENQUEUE: 'Failed to enqueue job',
  STORY_GENERATION_FAILED: 'Story generation failed',
  DEFAULT: 'Something went wrong while weaving your story.',
  TEXT_TOO_SHORT: `Text must be at least ${MIN_TEXT_LENGTH} characters long`,
  AUDIO_FILE_REQUIRED: 'Audio file is required',
  AUDIO_DATA_REQUIRED: 'Audio data is required',
} as const;

/**
 * Authentication redirect path for the create page
 * Users are redirected here if not authenticated
 */
export const AUTH_REDIRECT_PATH = '/auth?returnTo=/create';

/**
 * CSS animation classes for page transitions
 */
export const ANIMATION_CLASSES = {
  FADE_IN_UP: 'animate-fade-in-up',
  FADE_IN: 'animate-fade-in',
} as const;
