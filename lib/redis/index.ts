/**
 * Redis Module
 * 
 * Provides a robust, production-ready Redis connection manager with:
 * - Automatic reconnection and error handling
 * - Health monitoring
 * - Type-safe configuration
 * - Support for URL-based and parameter-based connections
 * - TLS support
 */

// Main connection API
export {
  getRedisConnection,
  isRedisConnected,
  healthCheck,
  closeRedisConnection,
  getConnectionState,
  waitForRedisReady,
  resetRedisConnection,
} from './connection';

// Configuration
export { redisConfig, createRedisOptions } from './config';

// Types
export type {
  RedisConnectionState,
  RedisConnectionStatus,
  ConnectionHealth,
  RedisConfig,
  ParsedRedisUrl,
} from './types';

// Utilities (for advanced use cases)
export {
  parseRedisUrl,
  isTlsUrl,
  createTlsConfig,
  getErrorCode,
  getErrorMessage,
} from './utils';

export {
  shouldReconnectOnError,
  createErrorContext,
  getTroubleshootingTip,
} from './errors';

export { REDIS_CONSTANTS, RECONNECTABLE_ERROR_CODES } from './constants';

// Services
export {
  ImageCacheService,
  getImageCacheService,
  resetImageCacheService,
} from './services/ImageCacheService';
