/**
 * Retry utility with configurable strategies
 * Provides exponential backoff, linear, and fixed delay strategies
 */

/**
 * Retry strategy type
 */
export type RetryStrategy = 'exponential' | 'linear' | 'fixed';

/**
 * Retry configuration
 */
export interface RetryConfig {
  maxRetries?: number;
  baseDelay?: number;
  maxDelay?: number;
  strategy?: RetryStrategy;
  shouldRetry?: (error: Error) => boolean;
  onRetry?: (attempt: number, error: Error, delay: number) => void;
}

/**
 * Default retry configuration
 */
const DEFAULT_CONFIG: Required<Omit<RetryConfig, 'shouldRetry' | 'onRetry'>> = {
  maxRetries: 2,
  baseDelay: 1000,
  maxDelay: 10000,
  strategy: 'exponential',
};

/**
 * Calculates delay based on strategy
 */
function calculateDelay(
  attempt: number,
  baseDelay: number,
  maxDelay: number,
  strategy: RetryStrategy
): number {
  let delay: number;

  switch (strategy) {
    case 'exponential':
      delay = baseDelay * Math.pow(2, attempt);
      break;
    case 'linear':
      delay = baseDelay * (attempt + 1);
      break;
    case 'fixed':
      delay = baseDelay;
      break;
    default:
      delay = baseDelay * Math.pow(2, attempt);
  }

  return Math.min(delay, maxDelay);
}

/**
 * Default shouldRetry function
 * Retries on transient errors, but not on auth/validation errors
 */
function defaultShouldRetry(error: Error): boolean {
  const errorMessage = error.message.toLowerCase();
  
  // Don't retry on these errors
  const nonRetryableErrors = [
    'unauthorized',
    'invalid',
    'forbidden',
    'not found',
    'bad request',
    'authentication',
    'authorization',
  ];

  return !nonRetryableErrors.some(keyword => errorMessage.includes(keyword));
}

/**
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retries a function with configurable strategy and backoff
 * 
 * @param fn - Function to retry
 * @param config - Retry configuration
 * @returns Result of the function
 * @throws Last error if all retries fail
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  config: RetryConfig = {}
): Promise<T> {
  const {
    maxRetries = DEFAULT_CONFIG.maxRetries,
    baseDelay = DEFAULT_CONFIG.baseDelay,
    maxDelay = DEFAULT_CONFIG.maxDelay,
    strategy = DEFAULT_CONFIG.strategy,
    shouldRetry = defaultShouldRetry,
    onRetry,
  } = config;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Check if we should retry this error
      if (!shouldRetry(lastError)) {
        throw lastError; // Don't retry on non-retryable errors
      }

      // If this was the last attempt, throw the error
      if (attempt === maxRetries) {
        throw lastError;
      }

      // Calculate delay and wait before retrying
      const delay = calculateDelay(attempt, baseDelay, maxDelay, strategy);

      // Call onRetry callback if provided
      if (onRetry) {
        onRetry(attempt + 1, lastError, delay);
      }

      await sleep(delay);
    }
  }

  throw lastError || new Error('Retry failed');
}

/**
 * Retry with exponential backoff (convenience function)
 */
export async function retryExponential<T>(
  fn: () => Promise<T>,
  maxRetries: number = 2,
  baseDelay: number = 1000
): Promise<T> {
  return retryWithBackoff(fn, {
    maxRetries,
    baseDelay,
    strategy: 'exponential',
  });
}

/**
 * Retry with linear backoff (convenience function)
 */
export async function retryLinear<T>(
  fn: () => Promise<T>,
  maxRetries: number = 2,
  baseDelay: number = 1000
): Promise<T> {
  return retryWithBackoff(fn, {
    maxRetries,
    baseDelay,
    strategy: 'linear',
  });
}

/**
 * Retry with fixed delay (convenience function)
 */
export async function retryFixed<T>(
  fn: () => Promise<T>,
  maxRetries: number = 2,
  delay: number = 1000
): Promise<T> {
  return retryWithBackoff(fn, {
    maxRetries,
    baseDelay: delay,
    strategy: 'fixed',
  });
}
