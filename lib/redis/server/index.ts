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
  
  // Sync connection getters (requires prior initialization)
  getConnectionSync,
  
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
} from '../core/UnifiedConnectionManager';

export {
  Mutex,
  createMutex,
} from '../core/Mutex';

export {
  ConnectionState,
  type ConnectionStatus,
  type IConnectionState,
} from '../core/ConnectionState';

// ============================================================================
// Convenience aliases for common operations
// ============================================================================

import { getConnectionHealth } from '../core/UnifiedConnectionManager';

/**
 * Health check convenience function
 */
export async function healthCheck(): Promise<{ healthy: boolean; error?: string }> {
  const health = await getConnectionHealth('general');
  return {
    healthy: health.healthy,
    error: health.error,
  };
}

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
