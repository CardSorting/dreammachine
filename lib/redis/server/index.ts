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

// ============================================================================
// Core Unified Connection Manager (Recommended)
// ============================================================================

export {
  // Async connection getters (recommended)
  getConnectionAsync,
  getRedisConnectionAsync,
  getBullMQConnectionAsync,
  
  // Sync connection getters (requires prior initialization)
  getConnectionSync,
  getRedisConnectionSync,
  getBullMQConnectionSync,
  
  // Connection health and state
  getConnectionHealth,
  getConnectionState,
  isConnectionReady,
  
  // Connection lifecycle
  closeConnection,
  shutdownConnections,
  setConnectionEventCallbacks,
  resetConnectionManager,
  
  // Types
  type ConnectionType,
  type ConnectionHealth,
  type ConnectionEventCallbacks,
} from '../core';

export {
  Mutex,
  createMutex,
  ConnectionState,
  type ConnectionStatus,
  type IConnectionState,
} from '../core';

// ============================================================================
// Legacy Connection APIs (Backward Compatibility)
// ============================================================================

// General Redis connection (backward compatible)
export {
  getRedisConnection,
  getRedisConnectionForBullMQ,
  isRedisConnected,
  healthCheck,
  closeRedisConnection,
  waitForRedisReady,
  resetRedisConnection,
  // Re-export as legacy name for compatibility
  getConnectionState as getLegacyConnectionState,
} from '../connection';

// BullMQ connection (backward compatible)
export {
  getBullMQConnection,
  // getBullMQConnectionAsync already exported from core
  isBullMQConnectionReady,
  getBullMQConnectionState,
  closeBullMQConnection,
  resetBullMQConnection,
  type BullMQConnectionState,
} from '../bullmq-connection';

// ============================================================================
// Configuration
// ============================================================================

export { 
  redisConfig, 
  createRedisOptions,
  createRedisOptionsForBullMQ,
} from '../config';

// ============================================================================
// Types
// ============================================================================

export type {
  RedisConnectionState,
  RedisConnectionStatus,
  RedisConfig,
  ParsedRedisUrl,
  RedisEnv,
} from '../types';

// ============================================================================
// Utilities
// ============================================================================

export {
  parseRedisUrl,
  isTlsUrl,
  isCloudProviderRequiringTls,
  getCloudProviderInfo,
  createTlsConfig,
  createTlsConfigForHost,
  getErrorCode,
  getErrorMessage,
  maskCredentials,
  maskConfigSecrets,
  createSafeError,
  validateRedisUrl,
  validateConnectionParams,
  type TlsConfigOptions,
  type RedisTlsConfig,
} from '../utils';

export {
  shouldReconnectOnError,
  createErrorContext,
  getTroubleshootingTip,
  type ErrorContext,
} from '../errors';

export { 
  REDIS_CONSTANTS, 
  RECONNECTABLE_ERROR_CODES,
  REDIS_PROTOCOLS,
} from '../constants';

// ============================================================================
// Services
// ============================================================================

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

export {
  VideoRateLimiterService,
  getVideoRateLimiterService,
  type VideoRateLimitConfig,
  type VideoRateLimitResult,
} from '../services/VideoRateLimiterService';
