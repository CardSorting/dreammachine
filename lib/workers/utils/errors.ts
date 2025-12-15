/**
 * Worker Error Utilities
 * 
 * Custom error classes and error handling utilities
 * 
 * @module lib/workers/utils/errors
 */

/**
 * Base worker error
 */
export class WorkerError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'WorkerError';
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Worker configuration error
 */
export class WorkerConfigError extends WorkerError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'WORKER_CONFIG_ERROR', context);
    this.name = 'WorkerConfigError';
  }
}

/**
 * Worker lifecycle error
 */
export class WorkerLifecycleError extends WorkerError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'WORKER_LIFECYCLE_ERROR', context);
    this.name = 'WorkerLifecycleError';
  }
}

/**
 * Connection error
 */
export class ConnectionError extends WorkerError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'CONNECTION_ERROR', context);
    this.name = 'ConnectionError';
  }
}

/**
 * Bootstrap error
 */
export class BootstrapError extends WorkerError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'BOOTSTRAP_ERROR', context);
    this.name = 'BootstrapError';
  }
}

/**
 * Format error for logging
 */
export function formatErrorForLogging(error: unknown): {
  message: string;
  name: string;
  code?: string;
  stack?: string;
  context?: Record<string, unknown>;
} {
  if (error instanceof WorkerError) {
    return {
      message: error.message,
      name: error.name,
      code: error.code,
      stack: error.stack,
      context: error.context,
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
      name: error.name,
      stack: error.stack,
    };
  }

  return {
    message: String(error),
    name: 'UnknownError',
  };
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof ConnectionError) {
    return true;
  }

  if (error instanceof Error) {
    // Network errors are typically retryable
    const networkErrors = ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNRESET'];
    return networkErrors.some((code) => error.message.includes(code));
  }

  return false;
}
