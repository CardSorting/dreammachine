/**
 * Error handling utilities for Neon
 */

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'An unknown error occurred';
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class PermissionError extends Error {
  constructor(
    message: string,
    public readonly resource?: string,
    public readonly action?: string
  ) {
    super(message);
    this.name = 'PermissionError';
  }
}
