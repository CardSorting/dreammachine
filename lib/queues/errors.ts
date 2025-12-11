/**
 * Base error class for queue operations
 */
export class QueueError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'QueueError';
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Error thrown when a job is not found
 */
export class JobNotFoundError extends QueueError {
  constructor(jobId: string) {
    super(`Job not found: ${jobId}`, 'JOB_NOT_FOUND');
    this.name = 'JobNotFoundError';
  }
}

/**
 * Error thrown when a job operation fails
 */
export class JobOperationError extends QueueError {
  constructor(
    message: string,
    public readonly jobId?: string,
    cause?: Error
  ) {
    super(message, 'JOB_OPERATION_ERROR', cause);
    this.name = 'JobOperationError';
  }
}

/**
 * Error thrown when a queue operation fails
 */
export class QueueOperationError extends QueueError {
  constructor(
    message: string,
    cause?: Error
  ) {
    super(message, 'QUEUE_OPERATION_ERROR', cause);
    this.name = 'QueueOperationError';
  }
}

/**
 * Error thrown when queue creation fails
 */
export class QueueCreationError extends QueueError {
  constructor(queueName: string, cause?: Error) {
    super(`Failed to create queue: ${queueName}`, 'QUEUE_CREATION_ERROR', cause);
    this.name = 'QueueCreationError';
  }
}

/**
 * Error thrown when worker creation fails
 */
export class WorkerCreationError extends QueueError {
  constructor(queueName: string, cause?: Error) {
    super(`Failed to create worker: ${queueName}`, 'WORKER_CREATION_ERROR', cause);
    this.name = 'WorkerCreationError';
  }
}

/**
 * Error thrown when Redis connection fails
 */
export class RedisConnectionError extends QueueError {
  constructor(message: string, cause?: Error) {
    super(message, 'REDIS_CONNECTION_ERROR', cause);
    this.name = 'RedisConnectionError';
  }
}

/**
 * Error thrown when job processing fails
 */
export class JobProcessingError extends QueueError {
  constructor(
    message: string,
    public readonly jobId?: string,
    cause?: Error
  ) {
    super(message, 'JOB_PROCESSING_ERROR', cause);
    this.name = 'JobProcessingError';
  }
}

/**
 * Error recovery strategies
 */
export type ErrorRecoveryStrategy = 'retry' | 'fail' | 'skip' | 'requeue';

/**
 * Determine recovery strategy based on error
 */
export function getErrorRecoveryStrategy(error: Error): ErrorRecoveryStrategy {
  // Retry on transient errors
  if (error instanceof RedisConnectionError) {
    return 'retry';
  }

  // Retry on job processing errors (they may be transient)
  if (error instanceof JobProcessingError) {
    return 'retry';
  }

  // Fail on configuration errors
  if (error instanceof QueueCreationError || error instanceof WorkerCreationError) {
    return 'fail';
  }

  // Retry on unknown errors (assume transient)
  return 'retry';
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error: Error): boolean {
  const strategy = getErrorRecoveryStrategy(error);
  return strategy === 'retry' || strategy === 'requeue';
}

/**
 * Format error for logging
 */
export function formatErrorForLogging(error: Error): {
  name: string;
  message: string;
  code?: string;
  stack?: string;
  cause?: string;
} {
  const formatted: ReturnType<typeof formatErrorForLogging> = {
    name: error.name,
    message: error.message,
  };

  if (error instanceof QueueError) {
    formatted.code = error.code;
  }

  if (error.stack) {
    formatted.stack = error.stack;
  }

  if (error.cause instanceof Error) {
    formatted.cause = error.cause.message;
  }

  return formatted;
}

