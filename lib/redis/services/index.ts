/**
 * Redis Services
 * Exports all Redis service modules
 * 
 * @module lib/redis/services
 * @server-only This module should NEVER be imported in client-side code
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Redis services can only be used on the server');
}

export {
  ImageCacheService,
  getImageCacheService,
  resetImageCacheService,
} from './ImageCacheService';

export {
  StoryCacheService,
  getStoryCacheService,
} from './StoryCacheService';

export {
  RateLimiterService,
  getRateLimiterService,
} from './RateLimiterService';

export {
  VideoRateLimiterService,
  getVideoRateLimiterService,
  type VideoRateLimitConfig,
  type VideoRateLimitResult,
} from './VideoRateLimiterService';
