/**
 * Error Handlers
 * Unified error handling for queue operations
 * Eliminates duplicate error handling patterns
 * 
 * @module lib/queues/helpers/errorHandlers
 */

import {
  QueueError,
  JobNotFoundError,
  JobOperationError,
  QueueOperationError,
  isRetryableError,
  formatErrorForLogging,
} from '../errors';

/**
 * Handle queue operation errors
 * Provides unified error handling and transformation
 * 
 * @param error - Error to handle
 * @param context - Operation context
 * @returns Formatted error
 */
export function handleQueueError(
  error: unknown,
  context: {
    operation: string;
    queueName?: string;
    jobId?: string;
  }
): QueueError {
  if (error instanceof QueueError) {
    return error;
  }

  const errorMessage = error instanceof Error ? error.message : 'Unknown error';
  const fullMessage = `${context.operation} failed${context.queueName ? ` for queue ${context.queueName}` : ''}${context.jobId ? ` (job: ${context.jobId})` : ''}: ${errorMessage}`;

  if (context.jobId) {
    return new JobOperationError(fullMessage, context.jobId, error instanceof Error ? error : undefined);
  }

  return new QueueOperationError(fullMessage, error instanceof Error ? error : undefined);
}

/**
 * Handle job not found errors
 * 
 * @param jobId - Job ID
 * @returns JobNotFoundError
 */
export function handleJobNotFound(jobId: string): JobNotFoundError {
  return new JobNotFoundError(jobId);
}

/**
 * Check if error is retryable and handle accordingly
 * 
 * @param error - Error to check
 * @param retryFn - Retry function
 * @param maxRetries - Maximum number of retries
 * @returns Result of retry function or error
 */
export async function handleRetryableError<T>(
  error: unknown,
  retryFn: () => Promise<T>,
  maxRetries: number = 3
): Promise<T> {
  if (!isRetryableError(error instanceof Error ? error : new Error(String(error)))) {
    throw error;
  }

  let lastError = error;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await retryFn();
    } catch (retryError) {
      lastError = retryError;
      if (attempt < maxRetries - 1) {
        // Exponential backoff
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

/**
 * Log error with context
 * 
 * @param error - Error to log
 * @param context - Error context
 */
export function logQueueError(
  error: unknown,
  context: {
    operation: string;
    queueName?: string;
    jobId?: string;
    [key: string]: any;
  }
): void {
  const formattedError = formatErrorForLogging(
    error instanceof Error ? error : new Error(String(error))
  );

  console.error(`[QueueError] ${context.operation}:`, {
    ...formattedError,
    ...context,
  });
}
