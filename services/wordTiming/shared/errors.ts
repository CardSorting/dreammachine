/**
 * Custom error classes for word timing operations
 * Provides standardized error types and messages
 */

/**
 * Base error class for word timing operations
 */
export class WordTimingError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'WordTimingError';
    Object.setPrototypeOf(this, WordTimingError.prototype);
  }
}

/**
 * Validation error for word timing validation failures
 */
export class WordTimingValidationError extends WordTimingError {
  constructor(
    message: string,
    public readonly validationErrors: string[],
    context?: Record<string, unknown>
  ) {
    super(message, 'VALIDATION_ERROR', context);
    this.name = 'WordTimingValidationError';
    Object.setPrototypeOf(this, WordTimingValidationError.prototype);
  }
}

/**
 * Transcription error for audio transcription failures
 */
export class TranscriptionError extends WordTimingError {
  constructor(
    message: string,
    public readonly originalError?: Error,
    context?: Record<string, unknown>
  ) {
    super(message, 'TRANSCRIPTION_ERROR', context);
    this.name = 'TranscriptionError';
    Object.setPrototypeOf(this, TranscriptionError.prototype);
  }
}

/**
 * Extraction error for word timing extraction failures
 */
export class ExtractionError extends WordTimingError {
  constructor(
    message: string,
    public readonly originalError?: Error,
    context?: Record<string, unknown>
  ) {
    super(message, 'EXTRACTION_ERROR', context);
    this.name = 'ExtractionError';
    Object.setPrototypeOf(this, ExtractionError.prototype);
  }
}

/**
 * Transformation error for word timing transformation failures
 */
export class TransformationError extends WordTimingError {
  constructor(
    message: string,
    public readonly originalError?: Error,
    context?: Record<string, unknown>
  ) {
    super(message, 'TRANSFORMATION_ERROR', context);
    this.name = 'TransformationError';
    Object.setPrototypeOf(this, TransformationError.prototype);
  }
}

/**
 * Configuration error for invalid configuration
 */
export class ConfigurationError extends WordTimingError {
  constructor(
    message: string,
    context?: Record<string, unknown>
  ) {
    super(message, 'CONFIGURATION_ERROR', context);
    this.name = 'ConfigurationError';
    Object.setPrototypeOf(this, ConfigurationError.prototype);
  }
}

/**
 * Error factory functions for creating standardized errors
 */
export const errorFactory = {
  /**
   * Create a validation error
   */
  validation: (
    message: string,
    validationErrors: string[],
    context?: Record<string, unknown>
  ): WordTimingValidationError => {
    return new WordTimingValidationError(message, validationErrors, context);
  },

  /**
   * Create a transcription error
   */
  transcription: (
    message: string,
    originalError?: Error,
    context?: Record<string, unknown>
  ): TranscriptionError => {
    return new TranscriptionError(message, originalError, context);
  },

  /**
   * Create an extraction error
   */
  extraction: (
    message: string,
    originalError?: Error,
    context?: Record<string, unknown>
  ): ExtractionError => {
    return new ExtractionError(message, originalError, context);
  },

  /**
   * Create a transformation error
   */
  transformation: (
    message: string,
    originalError?: Error,
    context?: Record<string, unknown>
  ): TransformationError => {
    return new TransformationError(message, originalError, context);
  },

  /**
   * Create a configuration error
   */
  configuration: (
    message: string,
    context?: Record<string, unknown>
  ): ConfigurationError => {
    return new ConfigurationError(message, context);
  },
};

/**
 * Standard error messages
 */
export const ERROR_MESSAGES = {
  VALIDATION_FAILED: 'Word timing validation failed',
  NO_WORD_TIMINGS: 'No word timings available',
  EMPTY_WORD_TIMINGS: 'Word timings array is empty',
  INVALID_WORD_TIMING: 'Invalid word timing object',
  TRANSCRIPTION_FAILED: 'Audio transcription failed',
  EXTRACTION_FAILED: 'Word timing extraction failed',
  TRANSFORMATION_FAILED: 'Word timing transformation failed',
  INVALID_CONFIGURATION: 'Invalid configuration',
  API_KEY_MISSING: 'API key is missing',
  API_KEY_INVALID: 'API key is invalid',
  AUDIO_INVALID: 'Invalid audio blob',
  AUDIO_EMPTY: 'Audio blob is empty',
} as const;

/**
 * Helper to extract error message from unknown error
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'Unknown error occurred';
}

/**
 * Helper to check if error is a WordTimingError
 */
export function isWordTimingError(error: unknown): error is WordTimingError {
  return error instanceof WordTimingError;
}

/**
 * Helper to check if error is retryable
 */
export function isRetryableError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  // Don't retry on validation or configuration errors
  if (
    error instanceof WordTimingValidationError ||
    error instanceof ConfigurationError
  ) {
    return false;
  }

  // Don't retry on auth errors
  const errorMessage = error.message.toLowerCase();
  const nonRetryableKeywords = [
    'unauthorized',
    'forbidden',
    'invalid api key',
    'authentication',
    'authorization',
  ];

  return !nonRetryableKeywords.some(keyword => errorMessage.includes(keyword));
}
