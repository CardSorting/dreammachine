/**
 * Image Generation Errors
 * Custom error classes for image generation with proper inheritance
 * Error codes and categories for better error handling
 * 
 * @module services/imageBufferService/errors/ImageGenerationErrors
 */

/**
 * Base error class for image generation errors
 */
export class ImageGenerationError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly category: 'generation' | 'queue' | 'network' | 'validation' | 'timeout' | 'unknown',
    public readonly recoverable: boolean = false,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'ImageGenerationError';
    Object.setPrototypeOf(this, ImageGenerationError.prototype);
  }
}

/**
 * Error codes
 */
export const ErrorCodes = {
  // Generation errors
  GENERATION_FAILED: 'IMAGE_GENERATION_FAILED',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  INVALID_PROMPT: 'INVALID_PROMPT',
  INVALID_FORMAT: 'INVALID_FORMAT',
  
  // Queue errors
  JOB_SUBMISSION_FAILED: 'JOB_SUBMISSION_FAILED',
  JOB_NOT_FOUND: 'JOB_NOT_FOUND',
  JOB_CANCELLED: 'JOB_CANCELLED',
  JOB_FAILED: 'JOB_FAILED',
  QUEUE_UNAVAILABLE: 'QUEUE_UNAVAILABLE',
  
  // Network errors
  NETWORK_ERROR: 'NETWORK_ERROR',
  API_ERROR: 'API_ERROR',
  TIMEOUT: 'TIMEOUT',
  
  // Validation errors
  INVALID_PARAMS: 'INVALID_PARAMS',
  MISSING_REQUIRED_FIELD: 'MISSING_REQUIRED_FIELD',
  
  // Unknown errors
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
} as const;

/**
 * Generation failed error
 */
export class GenerationFailedError extends ImageGenerationError {
  constructor(message: string, cause?: Error) {
    super(
      message,
      ErrorCodes.GENERATION_FAILED,
      'generation',
      true, // Recoverable
      cause
    );
    this.name = 'GenerationFailedError';
    Object.setPrototypeOf(this, GenerationFailedError.prototype);
  }
}

/**
 * Rate limit exceeded error
 */
export class RateLimitExceededError extends ImageGenerationError {
  constructor(
    message: string = 'Rate limit exceeded. Please try again later.',
    public readonly retryAfter?: number
  ) {
    super(
      message,
      ErrorCodes.RATE_LIMIT_EXCEEDED,
      'generation',
      true, // Recoverable
    );
    this.name = 'RateLimitExceededError';
    Object.setPrototypeOf(this, RateLimitExceededError.prototype);
  }
}

/**
 * Job submission failed error
 */
export class JobSubmissionFailedError extends ImageGenerationError {
  constructor(message: string, cause?: Error) {
    super(
      message,
      ErrorCodes.JOB_SUBMISSION_FAILED,
      'queue',
      true, // Recoverable
      cause
    );
    this.name = 'JobSubmissionFailedError';
    Object.setPrototypeOf(this, JobSubmissionFailedError.prototype);
  }
}

/**
 * Job not found error
 */
export class JobNotFoundError extends ImageGenerationError {
  constructor(jobId: string) {
    super(
      `Job not found: ${jobId}`,
      ErrorCodes.JOB_NOT_FOUND,
      'queue',
      false, // Not recoverable
    );
    this.name = 'JobNotFoundError';
    Object.setPrototypeOf(this, JobNotFoundError.prototype);
  }
}

/**
 * Job failed error
 */
export class JobFailedError extends ImageGenerationError {
  constructor(
    message: string,
    public readonly jobId: string,
    cause?: Error
  ) {
    super(
      message,
      ErrorCodes.JOB_FAILED,
      'queue',
      false, // Not recoverable (job already failed)
      cause
    );
    this.name = 'JobFailedError';
    Object.setPrototypeOf(this, JobFailedError.prototype);
  }
}

/**
 * Timeout error
 */
export class GenerationTimeoutError extends ImageGenerationError {
  constructor(
    message: string = 'Image generation timed out',
    public readonly timeoutMs: number
  ) {
    super(
      message,
      ErrorCodes.TIMEOUT,
      'timeout',
      true, // Recoverable
    );
    this.name = 'GenerationTimeoutError';
    Object.setPrototypeOf(this, GenerationTimeoutError.prototype);
  }
}

/**
 * Network error
 */
export class NetworkError extends ImageGenerationError {
  constructor(message: string, cause?: Error) {
    super(
      message,
      ErrorCodes.NETWORK_ERROR,
      'network',
      true, // Recoverable
      cause
    );
    this.name = 'NetworkError';
    Object.setPrototypeOf(this, NetworkError.prototype);
  }
}

/**
 * Validation error
 */
export class ValidationError extends ImageGenerationError {
  constructor(
    message: string,
    public readonly field?: string
  ) {
    super(
      message,
      ErrorCodes.INVALID_PARAMS,
      'validation',
      false, // Not recoverable (invalid input)
    );
    this.name = 'ValidationError';
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

/**
 * Check if error is recoverable
 */
export function isRecoverableError(error: unknown): boolean {
  if (error instanceof ImageGenerationError) {
    return error.recoverable;
  }
  return false;
}

/**
 * Check if error is a rate limit error
 */
export function isRateLimitError(error: unknown): boolean {
  return error instanceof RateLimitExceededError;
}

/**
 * Check if error is a timeout error
 */
export function isTimeoutError(error: unknown): boolean {
  return error instanceof GenerationTimeoutError;
}

/**
 * Extract error message from unknown error type
 */
export function extractErrorMessage(error: unknown): string {
  if (error instanceof ImageGenerationError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message);
  }
  return 'Unknown error occurred';
}

/**
 * Get error code from unknown error type
 */
export function extractErrorCode(error: unknown): string {
  if (error instanceof ImageGenerationError) {
    return error.code;
  }
  return ErrorCodes.UNKNOWN_ERROR;
}
