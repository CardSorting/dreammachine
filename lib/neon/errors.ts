/**
 * Custom error classes for Neon database operations
 */

export class NeonError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'NeonError';
    Object.setPrototypeOf(this, NeonError.prototype);
  }
}

export class DatabaseError extends NeonError {
  constructor(
    message: string,
    code?: string,
    details?: unknown
  ) {
    super(message, code, details);
    this.name = 'DatabaseError';
    Object.setPrototypeOf(this, DatabaseError.prototype);
  }
}

export class AuthenticationError extends NeonError {
  constructor(
    message: string,
    code?: string,
    details?: unknown
  ) {
    super(message, code, details);
    this.name = 'AuthenticationError';
    Object.setPrototypeOf(this, AuthenticationError.prototype);
  }
}

export class ValidationError extends NeonError {
  constructor(
    message: string,
    code?: string,
    details?: unknown
  ) {
    super(message, code, details);
    this.name = 'ValidationError';
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}
