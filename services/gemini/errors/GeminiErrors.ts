/**
 * Gemini Service Error Classes
 * Custom error types for Gemini service operations
 */

export class GeminiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'GeminiError';
    Object.setPrototypeOf(this, GeminiError.prototype);
  }
}

export class GeminiApiKeyError extends GeminiError {
  constructor(message: string = 'Gemini API key is required', cause?: unknown) {
    super(message, 'API_KEY_MISSING', cause);
    this.name = 'GeminiApiKeyError';
    Object.setPrototypeOf(this, GeminiApiKeyError.prototype);
  }
}

export class GeminiAuthError extends GeminiError {
  constructor(
    message: string = 'Authentication required for Gemini service',
    cause?: unknown
  ) {
    super(message, 'AUTH_REQUIRED', cause);
    this.name = 'GeminiAuthError';
    Object.setPrototypeOf(this, GeminiAuthError.prototype);
  }
}

export class GeminiRateLimitError extends GeminiError {
  constructor(
    message: string = 'Rate limit exceeded for Gemini service',
    cause?: unknown
  ) {
    super(message, 'RATE_LIMIT_EXCEEDED', cause);
    this.name = 'GeminiRateLimitError';
    Object.setPrototypeOf(this, GeminiRateLimitError.prototype);
  }
}

export class GeminiResponseError extends GeminiError {
  constructor(
    message: string = 'Failed to parse Gemini response',
    cause?: unknown
  ) {
    super(message, 'RESPONSE_PARSE_ERROR', cause);
    this.name = 'GeminiResponseError';
    Object.setPrototypeOf(this, GeminiResponseError.prototype);
  }
}

export class GeminiServiceError extends GeminiError {
  constructor(
    message: string = 'Gemini service error',
    cause?: unknown
  ) {
    super(message, 'SERVICE_ERROR', cause);
    this.name = 'GeminiServiceError';
    Object.setPrototypeOf(this, GeminiServiceError.prototype);
  }
}
