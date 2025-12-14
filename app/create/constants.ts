/**
 * Constants for the create page
 * Centralized configuration following best practices
 * 
 * All constants are exported from this single source of truth to follow DRY principles.
 * 
 * @see docs/CREATE_TO_VIDEO_FLOW.md for complete flow documentation
 * @see services/video-generation/flowConstants.ts for stage definitions
 */

import { FLOW_MESSAGES, PROGRESS_THRESHOLDS } from '@/services/video-generation/client';

/**
 * Polling interval for job status queries in milliseconds
 * @default 2000 (2 seconds)
 */
export const POLLING_INTERVAL_MS = 2000;

/**
 * Initial progress percentage when generation starts
 * Uses the first stage threshold from centralized config
 */
export const INITIAL_PROGRESS = PROGRESS_THRESHOLDS.AUDIO_ANALYSIS;

/**
 * Complete progress percentage when generation finishes
 */
export const COMPLETE_PROGRESS = 100;

/**
 * Minimum text length required for text input (legacy)
 * Text inputs must be at least this many characters long
 * @default 50
 */
export const MIN_TEXT_LENGTH = 50;

/**
 * Loading messages displayed during video generation
 * Uses centralized flow messages where available
 */
export const LOADING_MESSAGES = {
  AUDIO: FLOW_MESSAGES.ANALYZING_AUDIO,
  TEXT: 'Reading your essay...',
  INITIALIZING: 'Initializing...',
  GENERATING_IMAGES: FLOW_MESSAGES.GENERATING_IMAGES,
  RENDERING_VIDEO: FLOW_MESSAGES.RENDERING_VIDEO,
  COMPLETE: FLOW_MESSAGES.COMPLETE,
} as const;

/**
 * Error messages for video generation failures
 * All error messages are centralized here for consistency
 */
export const ERROR_MESSAGES = {
  AUDIO_TYPE_MISSING: 'Audio type missing',
  FAILED_TO_ENQUEUE: 'Failed to enqueue job',
  STORY_GENERATION_FAILED: 'Story generation failed',
  VIDEO_GENERATION_FAILED: 'Video generation failed',
  DEFAULT: 'Something went wrong while generating your video.',
  TEXT_TOO_SHORT: `Text must be at least ${MIN_TEXT_LENGTH} characters long`,
  AUDIO_FILE_REQUIRED: 'Audio file is required',
  AUDIO_DATA_REQUIRED: 'Audio data is required',
  ABORTED: FLOW_MESSAGES.ERROR_ABORTED,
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

/**
 * Re-export progress thresholds for convenience
 * @see services/video-generation/flowConstants.ts
 */
export { PROGRESS_THRESHOLDS } from '@/services/video-generation/client';
