/**
 * Core Worker Types
 * 
 * Centralized type definitions for worker infrastructure
 * 
 * @module lib/workers/core/types
 */

import type { Worker, Processor, WorkerOptions } from 'bullmq';
import type Redis from 'ioredis';

/**
 * Worker lifecycle states
 */
export enum WorkerLifecycleState {
  INITIALIZING = 'initializing',
  READY = 'ready',
  RUNNING = 'running',
  PAUSED = 'paused',
  STOPPING = 'stopping',
  STOPPED = 'stopped',
  ERROR = 'error',
}

/**
 * Worker metadata
 */
export interface WorkerMetadata {
  queueName: string;
  state: WorkerLifecycleState;
  createdAt: Date;
  startedAt?: Date;
  stoppedAt?: Date;
  lastError?: Error;
  stats: WorkerStats;
}

/**
 * Worker statistics
 */
export interface WorkerStats {
  jobsProcessed: number;
  jobsFailed: number;
  jobsActive: number;
  totalProcessingTimeMs: number;
  averageProcessingTimeMs: number;
  lastJobAt?: Date;
}

/**
 * Worker configuration
 */
export interface WorkerConfig {
  queueName: string;
  processor: Processor;
  options?: Partial<WorkerOptions>;
  metadata?: Partial<WorkerMetadata>;
}

/**
 * Worker instance with metadata
 */
export interface WorkerInstance {
  worker: Worker;
  metadata: WorkerMetadata;
}

/**
 * Connection configuration
 */
export interface ConnectionConfig {
  redisUrl: string;
  connectionType?: 'bullmq' | 'general';
  timeoutMs?: number;
  retryAttempts?: number;
  retryDelayMs?: number;
}

/**
 * Bootstrap configuration
 */
export interface BootstrapConfig {
  redisUrl: string;
  processType?: 'web' | 'worker';
  healthLogIntervalMs?: number;
  workerOptionsOverrides?: Partial<WorkerOptions>;
  connectionConfig?: Partial<ConnectionConfig>;
}

/**
 * Bootstrap result
 */
export interface BootstrapResult {
  workers: WorkerInstance[];
  redisConnection: Redis;
  shutdown: () => Promise<void>;
}

/**
 * Shutdown options
 */
export interface ShutdownOptions {
  timeoutMs?: number;
  force?: boolean;
  exitAfterShutdown?: boolean;
}

/**
 * Health check result
 */
export interface HealthCheckResult {
  healthy: boolean;
  timestamp: string;
  uptime: number;
  workers: WorkerHealthStatus[];
  redis: RedisHealthStatus;
  metrics: WorkerMetrics;
  // Optional resource information (available on Fly.io)
  resources?: {
    memory: {
      rssMB: number;
      heapUsedMB: number;
      heapTotalMB: number;
      limitMB: number;
      warning: boolean;
      critical: boolean;
    };
    platform: {
      isFlyIO: boolean;
      isCloudRun?: boolean;
      cloudRunService?: string;
      cloudRunRevision?: string;
      region?: string;
      machineId?: string;
    };
  };
}

/**
 * Worker health status
 */
export interface WorkerHealthStatus {
  name: string;
  state: WorkerLifecycleState;
  running: boolean;
  paused: boolean;
  concurrency: number;
  stats: WorkerStats;
}

/**
 * Redis health status
 */
export interface RedisHealthStatus {
  connected: boolean;
  status: string;
  latencyMs?: number;
  error?: string;
}

/**
 * Worker metrics
 */
export interface WorkerMetrics {
  jobsProcessed: number;
  jobsFailed: number;
  jobsActive: number;
  averageProcessingTimeMs: number;
  lastJobAt?: string;
  startedAt: string;
}
