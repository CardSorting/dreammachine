/**
 * Server-only Redis exports
 * 
 * WARNING: This module contains server-only code and should NEVER be imported
 * in client-side code (React components, hooks, etc.). Doing so will cause
 * bundling errors and expose server credentials.
 * 
 * For client-safe types and interfaces, use lib/redis/client instead.
 * 
 * @module lib/redis/server
 */

// Connection management (server-only)
export {
  getRedisConnection,
  getRedisConnectionForBullMQ,
  isRedisConnected,
  healthCheck,
  closeRedisConnection,
  getConnectionState,
  waitForRedisReady,
  resetRedisConnection,
} from '../connection';

// Configuration (server-only)
export { redisConfig, createRedisOptions } from '../config';

// Types (server-only connection types)
export type {
  RedisConnectionState,
  RedisConnectionStatus,
  ConnectionHealth,
  RedisConfig,
  ParsedRedisUrl,
} from '../types';

// Utilities (server-only)
export {
  parseRedisUrl,
  isTlsUrl,
  isCloudProviderRequiringTls,
  createTlsConfig,
  getErrorCode,
  getErrorMessage,
} from '../utils';

export {
  shouldReconnectOnError,
  createErrorContext,
  getTroubleshootingTip,
} from '../errors';

export { REDIS_CONSTANTS, RECONNECTABLE_ERROR_CODES } from '../constants';

// Services (server-only implementations)
export {
  ImageCacheService,
  getImageCacheService,
  resetImageCacheService,
} from '../services/ImageCacheService';

export {
  StoryCacheService,
  getStoryCacheService,
} from '../services/StoryCacheService';

export {
  RateLimiterService,
  getRateLimiterService,
} from '../services/RateLimiterService';
