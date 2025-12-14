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
 * @throws Error if connection cannot be established synchronously
 */
export function getRedisConnection(): Redis {
  try {
    // Try to get sync connection first (recommended path)
    return getConnectionSync('general');
  } catch {
    // If connection not ready, start async initialization
    // Note: This will throw, but ensures connection starts initializing
    getConnectionAsync('general').catch((error) => {
      console.error('[Redis] Failed to initialize connection:', error instanceof Error ? error.message : String(error));
    });
    
    // Throw to indicate connection not ready
    // Callers should use getRedisConnectionAsync() or wait for initialization
    throw new Error(
      'Redis connection not ready. Use getRedisConnectionAsync() for async initialization, ' +
      'or ensure connection is initialized before calling getRedisConnection().'
    );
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
 * @throws Error if connection cannot be established synchronously
 */
export function getRedisConnectionForBullMQ(): Redis {
  try {
    return getConnectionSync('bullmq');
  } catch {
    // Start async initialization for future calls
    getConnectionAsync('bullmq').catch((error) => {
      console.error('[Redis] Failed to initialize BullMQ connection:', error instanceof Error ? error.message : String(error));
    });
    
    // Throw to indicate connection not ready
    // Callers should use getBullMQConnectionAsync() or wait for initialization
    throw new Error(
      'BullMQ Redis connection not ready. Use getBullMQConnectionAsync() for async initialization, ' +
      'or ensure connection is initialized before calling getRedisConnectionForBullMQ().'
    );
  }
}
