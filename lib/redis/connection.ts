/**
 * Redis Connection Helper
 * 
 * Provides backward-compatible getRedisConnection function
 * that wraps the unified connection manager.
 * 
 * @deprecated Use getConnectionSync or getConnectionAsync from '../server' instead
 * @module lib/redis/connection
 */

// Server-only validation
if (typeof window !== 'undefined') {
  throw new Error('Redis connection can only be used on the server');
}

import { getConnectionSync } from './core/UnifiedConnectionManager';

/**
 * Get Redis connection (sync, general purpose)
 * 
 * @deprecated Use getConnectionSync from '../server' instead
 * @returns Redis connection instance
 */
export function getRedisConnection() {
  return getConnectionSync('general');
}
