/**
 * Upload Retry Service
 * Handles retry logic for upload operations with exponential backoff
 * 
 * @module services/shared/storage/upload/UploadRetryService
 */

import type { IUploadRetryService, RetryConfig } from './interfaces';
import { withRetry, type RetryOptions } from '../../../storage/core/resilience';
import { DownloadError, UploadError } from '../../../storage/core/errors';
import { loggers } from '../../logging';

const logger = loggers.storage;

/**
 * Default retry configuration for uploads
 */
const DEFAULT_RETRY_CONFIG: Required<RetryConfig> = {
  maxRetries: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 30000, // 30 seconds
  backoffMultiplier: 2,
};

/**
 * Upload Retry Service Implementation
 * Provides retry logic with exponential backoff for upload operations
 */
export class UploadRetryService implements IUploadRetryService {
  /**
   * Execute operation with retry logic
   */
  async execute<T>(
    operation: () => Promise<T>,
    config: RetryConfig = {}
  ): Promise<T> {
    const retryConfig: Required<RetryConfig> = {
      ...DEFAULT_RETRY_CONFIG,
      ...config,
    };

    const retryOptions: RetryOptions = {
      maxRetries: retryConfig.maxRetries,
      baseDelay: retryConfig.baseDelay,
      maxDelay: retryConfig.maxDelay,
      backoffMultiplier: retryConfig.backoffMultiplier,
      shouldRetry: (error: unknown) => this.isRetryable(error),
      onRetry: (error: unknown, attempt: number, delay: number) => {
        logger.warn('Retrying upload operation', {
          attempt,
          maxRetries: retryConfig.maxRetries,
          delay: Math.round(delay),
          error: error instanceof Error ? error.message : String(error),
        });
      },
    };

    try {
      const result = await withRetry(operation, retryOptions);
      return result.result;
    } catch (error) {
      // Log final failure
      logger.error('Upload operation failed after retries', error, {
        maxRetries: retryConfig.maxRetries,
      });
      throw error;
    }
  }

  /**
   * Check if error is retryable
   */
  isRetryable(error: unknown): boolean {
    // Network errors are retryable
    if (error instanceof DownloadError) {
      // 5xx errors are retryable, 4xx (except 429) are not
      const status = error.statusCode || 500;
      return status >= 500 || status === 429;
    }

    // Upload errors with 5xx status are retryable
    if (error instanceof UploadError) {
      const status = error.statusCode || 500;
      return status >= 500 || status === 429;
    }

    // Network-related errors are retryable
    if (error instanceof Error) {
      const message = error.message.toLowerCase();
      const retryablePatterns = [
        'network',
        'timeout',
        'econnreset',
        'enotfound',
        'econnrefused',
        'etimedout',
        'eai_again',
      ];
      
      return retryablePatterns.some(pattern => message.includes(pattern));
    }

    // Unknown errors are not retryable by default
    return false;
  }

  /**
   * Execute operation with timeout
   */
  async executeWithTimeout<T>(
    operation: () => Promise<T>,
    timeoutMs: number,
    operationName: string = 'Upload operation'
  ): Promise<T> {
    const { withTimeout } = await import('../../../storage/core/resilience');
    return withTimeout(operation, timeoutMs, operationName);
  }
}
