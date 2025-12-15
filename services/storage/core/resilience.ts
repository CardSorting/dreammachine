/**
 * Storage Resilience Utilities
 * Retry logic, circuit breaker, and error recovery
 * 
 * @module services/storage/core/resilience
 */

import { RETRY_CONFIG } from './config';
import { isRetryableError } from './errors';
import { createLogger } from '@/services/shared/logging/ImageGenerationLogger';

const logger = createLogger('StorageResilience');

/**
 * Retry options
 */
export interface RetryOptions {
  /** Maximum number of retries */
  readonly maxRetries?: number;
  /** Base delay in milliseconds */
  readonly baseDelay?: number;
  /** Maximum delay in milliseconds */
  readonly maxDelay?: number;
  /** Backoff multiplier */
  readonly backoffMultiplier?: number;
  /** Custom retry condition */
  readonly shouldRetry?: (error: unknown, attempt: number) => boolean;
  /** Called before each retry */
  readonly onRetry?: (error: unknown, attempt: number, delay: number) => void;
}

/**
 * Retry result with metadata
 */
export interface RetryResult<T> {
  /** Operation result */
  readonly result: T;
  /** Number of attempts made */
  readonly attempts: number;
  /** Total time spent in milliseconds */
  readonly totalDuration: number;
}

/**
 * Execute operation with exponential backoff retry
 * 
 * @param operation - Async operation to execute
 * @param options - Retry configuration
 * @returns Operation result with retry metadata
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<RetryResult<T>> {
  const {
    maxRetries = RETRY_CONFIG.maxRetries,
    baseDelay = RETRY_CONFIG.baseDelay,
    maxDelay = RETRY_CONFIG.maxDelay,
    backoffMultiplier = RETRY_CONFIG.backoffMultiplier,
    shouldRetry = isRetryableError,
    onRetry,
  } = options;

  const startTime = Date.now();
  let lastError: Error;
  let attempt = 0;

  while (attempt <= maxRetries) {
    try {
      const result = await operation();
      return {
        result,
        attempts: attempt + 1,
        totalDuration: Date.now() - startTime,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // Check if we should retry
      const canRetry = attempt < maxRetries && shouldRetry(error, attempt);
      
      if (!canRetry) {
        throw lastError;
      }
      
      // Calculate delay with exponential backoff and jitter
      const exponentialDelay = baseDelay * Math.pow(backoffMultiplier, attempt);
      const jitter = Math.random() * 0.3 * exponentialDelay; // 30% jitter
      const delay = Math.min(exponentialDelay + jitter, maxDelay);
      
      // Log retry attempt
      logger.warn(`Retrying operation`, {
        attempt: attempt + 1,
        maxRetries,
        delay: Math.round(delay),
        error: lastError.message,
      });
      
      // Call retry callback if provided
      if (onRetry) {
        onRetry(error, attempt, delay);
      }
      
      // Wait before retry
      await sleep(delay);
      attempt++;
    }
  }

  throw lastError!;
}

/**
 * Execute operation with simple retry (no backoff)
 * Useful for idempotent operations
 * 
 * @param operation - Async operation to execute
 * @param maxRetries - Maximum retry attempts
 * @param delay - Fixed delay between retries
 * @returns Operation result
 */
export async function withSimpleRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  delay: number = 1000
): Promise<T> {
  const result = await withRetry(operation, {
    maxRetries,
    baseDelay: delay,
    backoffMultiplier: 1, // No backoff - fixed delay
    maxDelay: delay,
  });
  
  return result.result;
}

/**
 * Execute operation with timeout
 * 
 * @param operation - Async operation to execute
 * @param timeoutMs - Timeout in milliseconds
 * @param operationName - Name for error messages
 * @returns Operation result
 * @throws Error if timeout is exceeded
 */
export async function withTimeout<T>(
  operation: () => Promise<T>,
  timeoutMs: number,
  operationName: string = 'Operation'
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const result = await Promise.race([
      operation(),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => {
          reject(new Error(`${operationName} timed out after ${timeoutMs}ms`));
        });
      }),
    ]);
    
    return result;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Circuit breaker state
 */
type CircuitState = 'closed' | 'open' | 'half-open';

/**
 * Circuit breaker for failing operations
 */
export class CircuitBreaker {
  private state: CircuitState = 'closed';
  private failures: number = 0;
  private lastFailureTime: number = 0;
  private successCount: number = 0;

  constructor(
    private readonly threshold: number = 5,
    private readonly resetTimeout: number = 30000,
    private readonly halfOpenMaxSuccess: number = 3
  ) {}

  /**
   * Execute operation with circuit breaker protection
   */
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      // Check if we should transition to half-open
      if (Date.now() - this.lastFailureTime >= this.resetTimeout) {
        this.state = 'half-open';
        this.successCount = 0;
        logger.info('Circuit breaker transitioning to half-open');
      } else {
        throw new Error('Circuit breaker is open - operation rejected');
      }
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failures = 0;
    
    if (this.state === 'half-open') {
      this.successCount++;
      if (this.successCount >= this.halfOpenMaxSuccess) {
        this.state = 'closed';
        logger.info('Circuit breaker closed');
      }
    }
  }

  private onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    this.successCount = 0;

    if (this.state === 'half-open') {
      this.state = 'open';
      logger.warn('Circuit breaker reopened from half-open');
    } else if (this.failures >= this.threshold) {
      this.state = 'open';
      logger.warn('Circuit breaker opened', { failures: this.failures });
    }
  }

  /**
   * Get current circuit state
   */
  getState(): CircuitState {
    return this.state;
  }

  /**
   * Reset the circuit breaker
   */
  reset(): void {
    this.state = 'closed';
    this.failures = 0;
    this.successCount = 0;
    this.lastFailureTime = 0;
  }
}

/**
 * Sleep for a specified duration
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Measure execution time of an operation
 */
export async function withTiming<T>(
  operation: () => Promise<T>,
  operationName: string,
  logResult: boolean = true
): Promise<{ result: T; duration: number }> {
  const startTime = Date.now();
  
  try {
    const result = await operation();
    const duration = Date.now() - startTime;
    
    if (logResult) {
      logger.debug(`${operationName} completed`, { duration });
    }
    
    return { result, duration };
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error(`${operationName} failed`, error, { duration });
    throw error;
  }
}
