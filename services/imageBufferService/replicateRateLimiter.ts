/**
 * Shared Replicate Rate Limiter Instance
 * Singleton pattern to ensure consistent rate limiting across all image generation calls
 */

import { RateLimiter, RateLimitConfig } from './RateLimiter';

// Create a singleton instance
let rateLimiterInstance: RateLimiter | null = null;

/**
 * Get or create the shared rate limiter instance
 */
export function getReplicateRateLimiter(config?: Partial<RateLimitConfig>): RateLimiter {
  if (!rateLimiterInstance) {
    rateLimiterInstance = new RateLimiter(config);
  }
  return rateLimiterInstance;
}

/**
 * Reset the rate limiter (useful for testing or recovery)
 */
export function resetReplicateRateLimiter(): void {
  if (rateLimiterInstance) {
    rateLimiterInstance.reset();
  }
}

/**
 * Get current rate limiter statistics
 */
export function getRateLimiterStats() {
  if (!rateLimiterInstance) {
    return null;
  }
  return rateLimiterInstance.getStats();
}
