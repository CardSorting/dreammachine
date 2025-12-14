/**
 * Storage Module Errors
 * Typed error classes for storage operations
 * 
 * @module services/storage/core/errors
 */

/**
 * Base error for all storage operations
 */
export class StorageOperationError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly isRetryable: boolean;
  readonly context?: Record<string, unknown>;

  constructor(
    message: string,
    options: {
      code?: string;
      statusCode?: number;
      isRetryable?: boolean;
      context?: Record<string, unknown>;
      cause?: Error;
    } = {}
  ) {
    super(message);
    this.name = 'StorageOperationError';
    this.code = options.code || 'STORAGE_ERROR';
    this.statusCode = options.statusCode || 500;
    this.isRetryable = options.isRetryable ?? false;
    this.context = options.context;
    
    if (options.cause) {
      this.cause = options.cause;
    }
  }
}

/**
 * Validation error for invalid inputs
 */
export class StorageValidationError extends StorageOperationError {
  readonly field?: string;
  readonly value?: unknown;

  constructor(
    message: string,
    field?: string,
    value?: unknown
  ) {
    super(message, {
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      isRetryable: false,
      context: { field, value },
    });
    this.name = 'StorageValidationError';
    this.field = field;
    this.value = value;
  }
}

/**
 * Authentication/authorization error
 */
export class StorageAuthError extends StorageOperationError {
  constructor(message: string = 'Unauthorized access') {
    super(message, {
      code: 'AUTH_ERROR',
      statusCode: 401,
      isRetryable: false,
    });
    this.name = 'StorageAuthError';
  }
}

/**
 * File not found error
 */
export class FileNotFoundError extends StorageOperationError {
  readonly path: string;

  constructor(path: string) {
    super(`File not found: ${path}`, {
      code: 'FILE_NOT_FOUND',
      statusCode: 404,
      isRetryable: false,
      context: { path },
    });
    this.name = 'FileNotFoundError';
    this.path = path;
  }
}

/**
 * File size exceeded error
 */
export class FileSizeExceededError extends StorageValidationError {
  readonly maxSize: number;
  readonly actualSize: number;

  constructor(maxSize: number, actualSize: number, fileType: string) {
    super(
      `${fileType} exceeds maximum size of ${(maxSize / 1024 / 1024).toFixed(1)}MB`,
      'size',
      actualSize
    );
    this.name = 'FileSizeExceededError';
    this.maxSize = maxSize;
    this.actualSize = actualSize;
  }
}

/**
 * Invalid file type error
 */
export class InvalidFileTypeError extends StorageValidationError {
  readonly allowedTypes: readonly string[];
  readonly actualType: string;

  constructor(allowedTypes: readonly string[], actualType: string) {
    super(
      `Invalid file type "${actualType}". Allowed types: ${allowedTypes.join(', ')}`,
      'contentType',
      actualType
    );
    this.name = 'InvalidFileTypeError';
    this.allowedTypes = allowedTypes;
    this.actualType = actualType;
  }
}

/**
 * Upload failed error
 */
export class UploadError extends StorageOperationError {
  constructor(
    message: string,
    statusCode: number = 500,
    cause?: Error
  ) {
    super(message, {
      code: 'UPLOAD_ERROR',
      statusCode,
      isRetryable: [408, 429, 500, 502, 503, 504].includes(statusCode),
      cause,
    });
    this.name = 'UploadError';
  }
}

/**
 * Download failed error
 */
export class DownloadError extends StorageOperationError {
  readonly sourceUrl: string;

  constructor(
    sourceUrl: string,
    statusCode: number = 500,
    cause?: Error
  ) {
    super(`Failed to download from ${sourceUrl}`, {
      code: 'DOWNLOAD_ERROR',
      statusCode,
      isRetryable: [408, 429, 500, 502, 503, 504].includes(statusCode),
      context: { sourceUrl },
      cause,
    });
    this.name = 'DownloadError';
    this.sourceUrl = sourceUrl;
  }
}

/**
 * Delete failed error
 */
export class DeleteError extends StorageOperationError {
  constructor(
    message: string,
    statusCode: number = 500,
    cause?: Error
  ) {
    super(message, {
      code: 'DELETE_ERROR',
      statusCode,
      isRetryable: false,
      cause,
    });
    this.name = 'DeleteError';
  }
}

/**
 * Check if an error is retryable
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof StorageOperationError) {
    return error.isRetryable;
  }
  
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      message.includes('network') ||
      message.includes('timeout') ||
      message.includes('econnreset') ||
      message.includes('socket hang up')
    );
  }
  
  return false;
}

/**
 * Extract error message from unknown error
 */
export function extractErrorMessage(error: unknown): string {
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
