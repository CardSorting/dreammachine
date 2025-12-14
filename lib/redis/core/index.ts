/**
 * Redis Core Module
 * 
 * Exports core utilities for Redis connection management.
 * 
 * @module lib/redis/core
 */

export { Mutex, createMutex } from './Mutex';
export { 
  ConnectionState, 
  type ConnectionStatus, 
  type IConnectionState 
} from './ConnectionState';

// Unified connection manager
export {
  getConnectionAsync,
  getConnectionSync,
  getConnectionHealth,
  getConnectionState,
  isConnectionReady,
  closeConnection,
  shutdownConnections,
  setConnectionEventCallbacks,
  resetConnectionManager,
  getRedisConnectionAsync,
  getBullMQConnectionAsync,
  getRedisConnectionSync,
  getBullMQConnectionSync,
  type ConnectionType,
  type ConnectionHealth,
  type ConnectionEventCallbacks,
} from './UnifiedConnectionManager';

