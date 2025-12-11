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
export function isRateLimitError(error: any): boolean {
  if (!error) return false;
  
  // Check HTTP status code
  if (error.status === 429) return true;
  
  // Check error message
  const message = error.message?.toLowerCase() || '';
  if (
    message.includes('rate limit') ||
    message.includes('too many requests') ||
    message.includes('429') ||
    message.includes('quota exceeded')
  ) {
    return true;
  }
  
  // Check Replicate-specific error codes
  if (error.code === 'RATE_LIMIT_EXCEEDED' || error.code === '429') {
    return true;
  }
  
  return false;
}

/**
 * Extract retry-after value from error or headers
 */
export function getRetryAfter(error: any): number | null {
  // Check for Retry-After header
  if (error.headers?.['retry-after']) {
    const retryAfter = parseInt(error.headers['retry-after'], 10);
    if (!isNaN(retryAfter)) {
      return retryAfter * 1000; // Convert to milliseconds
    }
  }
  
  // Check for retryAfter property
  if (error.retryAfter) {
    return error.retryAfter;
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
      } catch (error: any) {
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
              onRetry(attempt + 1, error);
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
    } catch (error: any) {
      lastError = error;
      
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
