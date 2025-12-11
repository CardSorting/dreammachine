/**
 * Unified Rate Limiter Service
 * Ensures single instance across client and server
 * Centralizes rate limiting for image generation
 * 
 * @module services/imageBufferService/core/RateLimiterService
 */

import { RateLimiter, type RateLimitConfig } from '../RateLimiter';

// Singleton rate limiter instance
let rateLimiterInstance: RateLimiter | null = null;

/**
 * Get or create the shared rate limiter instance
 * Ensures single instance across entire application
 * 
 * @param config - Optional rate limit configuration overrides
 * @returns Rate limiter instance
 */
export function getImageGenerationRateLimiter(
  config?: Partial<RateLimitConfig>
): RateLimiter {
  if (!rateLimiterInstance) {
    rateLimiterInstance = new RateLimiter(config);
  }
  return rateLimiterInstance;
}

/**
 * Reset the rate limiter (for testing or recovery)
 * 
 * @param config - Optional new configuration
 */
export function resetImageGenerationRateLimiter(
  config?: Partial<RateLimitConfig>
): void {
  if (rateLimiterInstance) {
    rateLimiterInstance.reset();
    if (config) {
      rateLimiterInstance.updateConfig(config);
    }
  } else if (config) {
    rateLimiterInstance = new RateLimiter(config);
  } else {
    rateLimiterInstance = null;
  }
}

/**
 * Get current rate limiter statistics
 * 
 * @returns Rate limiter stats or null if not initialized
 */
export function getRateLimiterStats() {
  if (!rateLimiterInstance) {
    return null;
  }
  return rateLimiterInstance.getStats();
}
