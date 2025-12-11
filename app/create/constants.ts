/**
 * Constants for the create page
 * Centralized configuration following best practices
 */

// Polling configuration
export const POLLING_INTERVAL_MS = 2000; // 2 seconds

// Progress configuration
export const INITIAL_PROGRESS = 10;
export const COMPLETE_PROGRESS = 100;

// Validation configuration
export const MIN_TEXT_LENGTH = 50;

// Loading messages
export const LOADING_MESSAGES = {
  AUDIO: 'Listening to your audio...',
  TEXT: 'Reading your essay...',
  INITIALIZING: 'Initializing...',
} as const;

// Error messages
export const ERROR_MESSAGES = {
  AUDIO_TYPE_MISSING: 'Audio type missing',
  FAILED_TO_ENQUEUE: 'Failed to enqueue job',
  STORY_GENERATION_FAILED: 'Story generation failed',
  DEFAULT: 'Something went wrong while weaving your story.',
  TEXT_TOO_SHORT: `Text must be at least ${MIN_TEXT_LENGTH} characters long`,
  AUDIO_FILE_REQUIRED: 'Audio file is required',
  AUDIO_DATA_REQUIRED: 'Audio data is required',
} as const;

// Routing configuration
export const AUTH_REDIRECT_PATH = '/auth?returnTo=/create';

// Animation classes
export const ANIMATION_CLASSES = {
  FADE_IN_UP: 'animate-fade-in-up',
  FADE_IN: 'animate-fade-in',
} as const;
