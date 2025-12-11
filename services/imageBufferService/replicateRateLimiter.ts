/**
 * Shared Replicate Rate Limiter Instance
 * DEPRECATED: Use getImageGenerationRateLimiter from core/RateLimiterService instead
 * This file is kept for backwards compatibility during migration
 * 
 * @deprecated Use getImageGenerationRateLimiter from './core/RateLimiterService'
 */

import { getImageGenerationRateLimiter, resetImageGenerationRateLimiter, getRateLimiterStats as getStats } from './core/RateLimiterService';
import type { RateLimitConfig } from './RateLimiter';

/**
 * Get or create the shared rate limiter instance
 * @deprecated Use getImageGenerationRateLimiter from './core/RateLimiterService'
 */
export function getReplicateRateLimiter(config?: Partial<RateLimitConfig>) {
  return getImageGenerationRateLimiter(config);
}

/**
 * Reset the rate limiter (useful for testing or recovery)
 * @deprecated Use resetImageGenerationRateLimiter from './core/RateLimiterService'
 */
export function resetReplicateRateLimiter(config?: Partial<RateLimitConfig>): void {
  resetImageGenerationRateLimiter(config);
}

/**
 * Get current rate limiter statistics
 * @deprecated Use getRateLimiterStats from './core/RateLimiterService'
 */
export function getRateLimiterStats() {
  return getStats();
}
