import type { RedisOptions } from 'ioredis';

/**
 * Redis connection status
 */
export type RedisConnectionStatus = 
  | 'disconnected' 
  | 'connecting' 
  | 'connected' 
  | 'ready' 
  | 'error';

/**
 * Redis connection state
 */
export interface RedisConnectionState {
  status: RedisConnectionStatus;
  lastError?: Error;
  connectedAt?: Date;
  reconnectCount: number;
}

/**
 * Connection health check result
 */
export interface ConnectionHealth {
  healthy: boolean;
  error?: string;
  latency?: number;
}

/**
 * Redis configuration interface
 */
export interface RedisConfig {
  /**
   * Redis connection URL (if provided)
   */
  url: string | undefined;

  /**
   * Redis host
   */
  host: string;

  /**
   * Redis port
   */
  port: number;

  /**
   * Redis password (if required)
   */
  password: string | undefined;

  /**
   * TLS enabled flag
   */
  tls: boolean;

  /**
   * Worker concurrency setting
   */
  workerConcurrency: number;

  /**
   * Connection options
   */
  connection: RedisOptions;
}

/**
 * Parsed Redis URL components
 */
export interface ParsedRedisUrl {
  host: string;
  port: number;
  username?: string;
  password?: string;
  tls: boolean;
}

/**
 * Environment variables for Redis configuration
 */
export interface RedisEnv {
  REDIS_URL?: string;
  REDIS_HOST?: string;
  REDIS_PORT?: number;
  REDIS_PASSWORD?: string;
  REDIS_TLS_ENABLED?: boolean;
  QUEUE_WORKER_CONCURRENCY?: number;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
}
