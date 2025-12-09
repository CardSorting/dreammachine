import { PostgrestError, AuthError } from '@supabase/supabase-js';

/**
 * Custom error classes for Supabase operations
 */

/**
 * Base error class for all Supabase-related errors
 */
export class SupabaseError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly originalError?: unknown
  ) {
    super(message);
    this.name = 'SupabaseError';
    Object.setPrototypeOf(this, SupabaseError.prototype);
  }
}

/**
 * Error thrown when a database operation fails
 */
export class DatabaseError extends SupabaseError {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly details?: string,
    public readonly hint?: string,
    public readonly originalError?: PostgrestError
  ) {
    super(message, code, originalError);
    this.name = 'DatabaseError';
    Object.setPrototypeOf(this, DatabaseError.prototype);
  }
}

/**
 * Error thrown when an authentication operation fails
 */
export class AuthenticationError extends SupabaseError {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly originalError?: AuthError
  ) {
    super(message, undefined, originalError);
    this.name = 'AuthenticationError';
    Object.setPrototypeOf(this, AuthenticationError.prototype);
  }
}

/**
 * Error thrown when a storage operation fails
 */
export class StorageError extends SupabaseError {
  constructor(
    message: string,
    public readonly statusCode?: number,
    public readonly originalError?: unknown
  ) {
    super(message, undefined, originalError);
    this.name = 'StorageError';
    Object.setPrototypeOf(this, StorageError.prototype);
  }
}

/**
 * Error thrown when a validation check fails
 */
export class ValidationError extends SupabaseError {
  constructor(
    message: string,
    public readonly field?: string,
    public readonly value?: unknown
  ) {
    super(message);
    this.name = 'ValidationError';
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

/**
 * Error thrown when a resource is not found
 */
export class NotFoundError extends SupabaseError {
  constructor(
    message: string,
    public readonly resource?: string,
    public readonly id?: string
  ) {
    super(message);
    this.name = 'NotFoundError';
    Object.setPrototypeOf(this, NotFoundError.prototype);
  }
}

/**
 * Error thrown when a user doesn't have permission to perform an operation
 */
export class PermissionError extends SupabaseError {
  constructor(
    message: string,
    public readonly resource?: string,
    public readonly action?: string
  ) {
    super(message);
    this.name = 'PermissionError';
    Object.setPrototypeOf(this, PermissionError.prototype);
  }
}

/**
 * Transform a PostgrestError into a DatabaseError
 */
export function handleDatabaseError(error: PostgrestError): DatabaseError {
  return new DatabaseError(
    error.message || 'Database operation failed',
    error.code,
    error.details,
    error.hint,
    error
  );
}

/**
 * Transform an AuthError into an AuthenticationError
 */
export function handleAuthError(error: AuthError): AuthenticationError {
  return new AuthenticationError(
    error.message || 'Authentication failed',
    error.status,
    error
  );
}

/**
 * Check if an error is a known Supabase error type
 */
export function isSupabaseError(error: unknown): error is SupabaseError {
  return error instanceof SupabaseError;
}

/**
 * Check if an error is a PostgrestError
 */
export function isPostgrestError(error: unknown): error is PostgrestError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error &&
    'details' in error
  );
}

/**
 * Check if an error is an AuthError
 */
export function isAuthError(error: unknown): error is AuthError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    'status' in error
  );
}

/**
 * Get a user-friendly error message from any error
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof SupabaseError) {
    return error.message;
  }
  if (isPostgrestError(error)) {
    return error.message || 'Database operation failed';
  }
  if (isAuthError(error)) {
    return error.message || 'Authentication failed';
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unexpected error occurred';
}

/**
 * Get error details for logging
 */
export function getErrorDetails(error: unknown): Record<string, unknown> {
  if (error instanceof DatabaseError) {
    return {
      type: 'DatabaseError',
      code: error.code,
      details: error.details,
      hint: error.hint,
    };
  }
  if (error instanceof AuthenticationError) {
    return {
      type: 'AuthenticationError',
      status: error.status,
    };
  }
  if (error instanceof StorageError) {
    return {
      type: 'StorageError',
      statusCode: error.statusCode,
    };
  }
  if (error instanceof ValidationError) {
    return {
      type: 'ValidationError',
      field: error.field,
      value: error.value,
    };
  }
  if (error instanceof NotFoundError) {
    return {
      type: 'NotFoundError',
      resource: error.resource,
      id: error.id,
    };
  }
  if (error instanceof PermissionError) {
    return {
      type: 'PermissionError',
      resource: error.resource,
      action: error.action,
    };
  }
  if (error instanceof Error) {
    return {
      type: 'Error',
      message: error.message,
      stack: error.stack,
    };
  }
  return {
    type: 'Unknown',
    error,
  };
}

