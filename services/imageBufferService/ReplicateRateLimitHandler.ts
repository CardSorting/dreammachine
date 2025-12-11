/**
 * Replicate Rate Limit Handler
 * Wraps Replicate API calls with rate limiting, retry logic, and error handling
 */

import { RateLimiter, RateLimitConfig } from './RateLimiter';

export interface ReplicateError extends Error {
  status?: number;
  code?: string;
  retryAfter?: number;
}

/**
 * Check if error is a rate limit error
 */
export function isRateLimitError(error: unknown): boolean {
  if (!error) return false;
  
  if (!error || typeof error !== 'object') return false;
  
  // Check HTTP status code
  if ('status' in error && (error as { status?: number }).status === 429) return true;
  
  // Check error message
  const message = ('message' in error && typeof error.message === 'string' 
    ? error.message.toLowerCase() 
    : '');
  if (
    message.includes('rate limit') ||
    message.includes('too many requests') ||
    message.includes('429') ||
    message.includes('quota exceeded')
  ) {
    return true;
  }
  
  // Check Replicate-specific error codes
  if ('code' in error) {
    const code = (error as { code?: string }).code;
    if (code === 'RATE_LIMIT_EXCEEDED' || code === '429') {
      return true;
    }
  }
  
  return false;
}

/**
 * Extract retry-after value from error or headers
 */
export function getRetryAfter(error: unknown): number | null {
  // Type guard for error with headers
  if (error && typeof error === 'object' && 'headers' in error) {
    const headers = (error as { headers?: Record<string, string> }).headers;
    if (headers?.['retry-after']) {
      const retryAfter = parseInt(headers['retry-after'], 10);
      if (!isNaN(retryAfter)) {
        return retryAfter * 1000; // Convert to milliseconds
      }
    }
  }
  
  // Check for retryAfter property
  if (error && typeof error === 'object' && 'retryAfter' in error) {
    const retryAfter = (error as { retryAfter?: number }).retryAfter;
    if (typeof retryAfter === 'number') {
      return retryAfter;
    }
  }
  
  return null;
}

/**
 * Wraps a function with rate limiting and retry logic
 */
export async function withRateLimit<T>(
  fn: () => Promise<T>,
  rateLimiter: RateLimiter,
  options: {
    maxRetries?: number;
    onRetry?: (retryCount: number, error: Error) => void;
  } = {}
): Promise<T> {
  const { maxRetries = 3, onRetry } = options;
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // Acquire token from rate limiter
      await rateLimiter.acquireToken();
      
      const startTime = Date.now();
      
      try {
        const result = await fn();
        const responseTime = Date.now() - startTime;
        rateLimiter.releaseToken(responseTime, true);
        return result;
      } catch (error: unknown) {
        const responseTime = Date.now() - startTime;
        rateLimiter.releaseToken(responseTime, false);
        
        // Check if it's a rate limit error
        if (isRateLimitError(error)) {
          rateLimiter.handleRateLimitError();
          
          // Get retry-after value if available
          const retryAfter = getRetryAfter(error);
          
          if (attempt < maxRetries) {
            const delay = retryAfter 
              ? retryAfter 
              : rateLimiter.calculateBackoffDelay(attempt);
            
            if (onRetry) {
              const err = error instanceof Error ? error : new Error(String(error));
              onRetry(attempt + 1, err);
            }
            
            console.warn(
              `⏳ Rate limit hit (attempt ${attempt + 1}/${maxRetries + 1}). ` +
              `Retrying after ${delay}ms...`
            );
            
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
        }
        
        throw error;
      }
    } catch (error: unknown) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // If not a rate limit error or out of retries, throw immediately
      if (!isRateLimitError(error) || attempt >= maxRetries) {
        throw error;
      }
    }
  }
  
  // Should never reach here, but TypeScript needs this
  throw lastError || new Error('Rate limit retry exhausted');
}

/**
 * Create a rate-limited wrapper for Replicate API calls
 */
export function createRateLimitedReplicateCall<T>(
  rateLimiter: RateLimiter
) {
  return async (
    fn: () => Promise<T>,
    options?: {
      maxRetries?: number;
      onRetry?: (retryCount: number, error: Error) => void;
    }
  ): Promise<T> => {
    return withRateLimit(fn, rateLimiter, options);
  };
}
