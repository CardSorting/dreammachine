/**
 * BullMQ Redis Connection Module
 * 
 * Provides backward-compatible exports for BullMQ connection management.
 * All functionality is now delegated to the unified connection manager.
 * 
 * @module lib/redis/bullmq-connection
 * @deprecated Use lib/redis/core/UnifiedConnectionManager for new code
 */

import Redis from 'ioredis';
import {
  getConnectionAsync,
  getConnectionSync,
  getConnectionHealth,
  getConnectionState,
  isConnectionReady,
  closeConnection,
  resetConnectionManager,
} from './core';
import type { ConnectionState } from './core';

/**
 * BullMQ connection state interface (for backward compatibility)
 */
export interface BullMQConnectionState {
  connection: Redis | null;
  status: 'disconnected' | 'connecting' | 'ready' | 'error' | 'closing';
  createdAt: Date | null;
  lastError: Error | null;
  reconnectCount: number;
  isInitializing: boolean;
}

/**
 * Get BullMQ Redis connection (synchronous)
 * 
 * @throws Error if connection is not yet initialized
 * @returns Redis connection instance
 */
export function getBullMQConnection(): Redis {
  return getConnectionSync('bullmq');
}

/**
 * Get BullMQ Redis connection (async - recommended)
 * Properly handles initialization and race conditions
 * 
 * @returns Promise resolving to Redis connection instance
 */
export async function getBullMQConnectionAsync(): Promise<Redis> {
  return getConnectionAsync('bullmq');
}

/**
 * Check if BullMQ connection is ready
 */
export function isBullMQConnectionReady(): boolean {
  return isConnectionReady('bullmq');
}

/**
 * Get BullMQ connection state
 */
export function getBullMQConnectionState(): Readonly<BullMQConnectionState> {
  const state = getConnectionState('bullmq');
  
  let connection: Redis | null = null;
  try {
    connection = getConnectionSync('bullmq');
  } catch {
    // Connection not ready
  }

  return {
    connection,
    status: mapConnectionStatus(state),
    createdAt: state.connectedAt,
    lastError: state.lastError,
    reconnectCount: state.reconnectCount,
    isInitializing: state.status === 'connecting',
  };
}

/**
 * Map unified state status to legacy status
 */
function mapConnectionStatus(
  state: ConnectionState
): BullMQConnectionState['status'] {
  switch (state.status) {
    case 'idle':
    case 'closed':
      return 'disconnected';
    case 'connecting':
    case 'reconnecting':
      return 'connecting';
    case 'ready':
      return 'ready';
    case 'closing':
      return 'closing';
    case 'error':
      return 'error';
    default:
      return 'disconnected';
  }
}

/**
 * Close BullMQ connection gracefully
 */
export async function closeBullMQConnection(): Promise<void> {
  await closeConnection('bullmq');
}

/**
 * Reset BullMQ connection (for testing only)
 * @internal
 */
export function resetBullMQConnection(): void {
  resetConnectionManager().catch(console.error);
}
