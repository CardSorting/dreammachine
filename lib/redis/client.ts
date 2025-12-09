import type Redis from 'ioredis';
import {
  getRedisConnection,
  isRedisConnected,
  healthCheck as connectionHealthCheck,
  closeRedisConnection,
  resetRedisConnection,
} from './connection';

/**
 * Create or get the singleton Redis client
 * 
 * This is a thin wrapper around the connection manager for backward compatibility.
 * The connection is shared across all BullMQ queues and workers.
 * 
 * @returns Redis client instance
 * @throws {Error} If configuration is invalid
 * @deprecated Use getRedisConnection() from './connection' instead
 */
export function createRedisClient(): Redis {
  return getRedisConnection();
}

/**
 * Get the existing Redis client instance
 * Returns null if not yet initialized
 * 
 * @deprecated Use getRedisConnection() from './connection' instead
 */
export function getRedisClient(): Redis | null {
  try {
    return getRedisConnection();
  } catch {
    return null;
  }
}

/**
 * Check if Redis client is connected
 * 
 * @deprecated Use isRedisConnected() from './connection' instead
 */
export async function isRedisConnectedCheck(): Promise<boolean> {
  return isRedisConnected();
}

/**
 * Health check for Redis connection
 * Performs a PING command to verify connectivity
 * 
 * @deprecated Use healthCheck() from './connection' instead
 */
export async function healthCheck(): Promise<{ healthy: boolean; error?: string }> {
  return connectionHealthCheck();
}

/**
 * Close Redis connection gracefully
 * Call this during application shutdown
 * 
 * @deprecated Use closeRedisConnection() from './connection' instead
 */
export async function closeRedisClient(): Promise<void> {
  await closeRedisConnection();
}

/**
 * Reset the Redis client instance (useful for testing)
 * @internal
 * 
 * @deprecated Use resetRedisConnection() from './connection' instead
 */
export function resetRedisClient(): void {
  resetRedisConnection();
}

// Re-export for convenience
export { getRedisConnection } from './connection';
