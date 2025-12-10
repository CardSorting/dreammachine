/**
 * Custom error classes for Veo operations
 * Follows existing error patterns from lib/supabase/errors.ts
 */

/**
 * Base error class for all Veo-related errors
 */
export class VeoError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly retryable: boolean = false,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'VeoError';
    Object.setPrototypeOf(this, VeoError.prototype);
  }
}

/**
 * Error thrown when Veo API call fails
 */
export class VeoApiError extends VeoError {
  constructor(
    message: string,
    public readonly statusCode?: number,
    cause?: Error
  ) {
    super(
      message,
      'VEO_API_ERROR',
      isRetryableStatusCode(statusCode),
      cause
    );
    this.name = 'VeoApiError';
  }
}

/**
 * Error thrown when operation times out
 */
export class VeoTimeoutError extends VeoError {
  constructor(message: string = 'Operation timed out', cause?: Error) {
    super(message, 'VEO_TIMEOUT', true, cause);
    this.name = 'VeoTimeoutError';
  }
}

/**
 * Error thrown when validation fails
 */
export class VeoValidationError extends VeoError {
  constructor(
    message: string,
    public readonly field?: string,
    public readonly value?: unknown,
    cause?: Error
  ) {
    super(message, 'VEO_VALIDATION_ERROR', false, cause);
    this.name = 'VeoValidationError';
  }
}

/**
 * Check if a status code indicates a retryable error
 */
function isRetryableStatusCode(statusCode?: number): boolean {
  if (!statusCode) return false;
  // 5xx errors are typically retryable
  if (statusCode >= 500) return true;
  // 429 (rate limit) is retryable
  if (statusCode === 429) return true;
  // 408 (timeout) is retryable
  if (statusCode === 408) return true;
  return false;
}
