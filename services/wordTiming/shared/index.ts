/**
 * Shared utilities for word timing operations
 * Central export point for all shared utilities
 */

// Validation
export {
  validateWordTiming,
  validateWordTimingArray,
  validateWordTimingWithContext,
  isValidWordTimingArray,
  filterValidWordTimings,
  type ValidationResult,
  type ValidationContext,
} from './validation';

// Transformers
export {
  generateTranscriptFromWordTimings,
  transformWordTimingToResponse,
  transformWordTimingsArray,
  normalizeWordTiming,
  normalizeWordTimings,
  transformPageSegmentToStoryPage,
  transformPageSegmentsToStoryPages,
  ensurePageHasTimingsAndTranscript,
  createPageSegment,
} from './transformers';

// Logger
export {
  logger,
  logHelpers,
  consoleAdapter,
} from './logger';

// Retry
export {
  retryWithBackoff,
  retryExponential,
  retryLinear,
  retryFixed,
  type RetryStrategy,
  type RetryConfig,
} from './retry';

// Errors
export {
  WordTimingError,
  WordTimingValidationError,
  TranscriptionError,
  ExtractionError,
  TransformationError,
  ConfigurationError,
  errorFactory,
  ERROR_MESSAGES,
  getErrorMessage,
  isWordTimingError,
  isRetryableError,
} from './errors';

// Types
export type {
  AudioTranscriptionResult,
  PageSegment,
} from './types';

// Word timing utils (re-export for convenience)
export {
  normalizeWordTimingsForPage,
  splitTranscriptByPages,
  calculatePageDurationFromTimings,
  validateWordTimings, // Deprecated, but kept for backward compatibility
} from './wordTimingUtils';
