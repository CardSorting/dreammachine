/**
 * Redis Connection Module
 * 
 * Provides backward-compatible exports for Redis connection management.
 * All functionality is now delegated to the unified connection manager.
 * 
 * @module lib/redis/connection
 * @deprecated Use lib/redis/core/UnifiedConnectionManager for new code
 */

// Server-only code validation
if (typeof window !== 'undefined') {
  throw new Error('Redis connection can only be used on the server');
}

import Redis from 'ioredis';
import type { RedisConnectionState, ConnectionHealth } from './types';
import {
  getConnectionAsync,
  getConnectionSync,
  getConnectionHealth as getCoreHealth,
  getConnectionState as getCoreState,
  isConnectionReady,
  closeConnection,
  shutdownConnections,
  resetConnectionManager,
} from './core';
import { redisConfig, createRedisOptionsForBullMQ } from './config';

/**
 * Get the Redis connection instance
 * Creates connection if it doesn't exist
 * 
 * @returns Redis connection instance
 */
export function getRedisConnection(): Redis {
  try {
    // Try to get sync connection first
    return getConnectionSync('general');
  } catch {
    // Fallback: start async initialization and return sync
    // This maintains backward compatibility with code that expects sync behavior
    getConnectionAsync('general').catch(console.error);
    
    // For the first call, create a connection directly
    // Subsequent calls will use the unified manager
    const options = require('./config').createRedisOptions();
    if (redisConfig.url) {
      return new Redis(redisConfig.url, options);
    }
    return new Redis(options);
  }
}

/**
 * Check if Redis connection is ready
 */
export function isRedisConnected(): Promise<boolean> {
  return Promise.resolve(isConnectionReady('general'));
}

/**
 * Perform health check on Redis connection
 */
export async function healthCheck(): Promise<{ healthy: boolean; error?: string }> {
  const health = await getCoreHealth('general');
  return {
    healthy: health.healthy,
    error: health.error,
  };
}

/**
 * Close Redis connection gracefully
 */
export async function closeRedisConnection(): Promise<void> {
  await closeConnection('general');
}

/**
 * Get connection state
 */
export function getConnectionState(): Readonly<RedisConnectionState> {
  const state = getCoreState('general');
  return {
    status: state.status === 'idle' ? 'disconnected' : state.status as RedisConnectionState['status'],
    lastError: state.lastError ?? undefined,
    connectedAt: state.connectedAt ?? undefined,
    reconnectCount: state.reconnectCount,
  };
}

/**
 * Wait for Redis connection to be ready
 * 
 * @param timeoutMs - Maximum time to wait in milliseconds
 * @returns Promise that resolves when connection is ready
 */
export async function waitForRedisReady(timeoutMs?: number): Promise<void> {
  // Use the unified manager which handles this internally
  await getConnectionAsync('general');
}

/**
 * Reset connection (useful for testing)
 * @internal
 */
export function resetRedisConnection(): void {
  resetConnectionManager().catch(console.error);
}

/**
 * Get a Redis connection configured for BullMQ
 * 
 * @deprecated Use getBullMQConnectionAsync() from './core' instead
 * This function is kept for backward compatibility.
 * 
 * @returns Redis connection instance
 */
export function getRedisConnectionForBullMQ(): Redis {
  try {
    return getConnectionSync('bullmq');
  } catch {
    // Start async initialization
    getConnectionAsync('bullmq').catch(console.error);
    
    // For the first call, create a connection directly
    const options = createRedisOptionsForBullMQ();
    if (redisConfig.url) {
      const urlForLogging = redisConfig.url.replace(/:[^:@]+@/, ':****@');
      console.log(`🔌 [BullMQ Legacy] Connecting via URL: ${urlForLogging.split('@')[1] || urlForLogging}`);
      return new Redis(redisConfig.url, options);
    }
    console.log(`🔌 [BullMQ Legacy] Connecting: ${redisConfig.host}:${redisConfig.port}`);
    return new Redis(options);
  }
}
