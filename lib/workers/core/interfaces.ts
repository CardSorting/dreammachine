/**
 * Core Worker Interfaces
 * 
 * Abstract interfaces for worker infrastructure components
 * 
 * @module lib/workers/core/interfaces
 */

import type { Worker, Processor, WorkerOptions } from 'bullmq';
import type Redis from 'ioredis';
import type {
  WorkerConfig,
  WorkerInstance,
  WorkerMetadata,
  ConnectionConfig,
  BootstrapConfig,
  BootstrapResult,
  ShutdownOptions,
  HealthCheckResult,
} from './types';

/**
 * Worker lifecycle manager interface
 */
export interface IWorkerLifecycleManager {
  /**
   * Create and initialize a worker
   */
  createWorker(config: WorkerConfig): Promise<WorkerInstance>;

  /**
   * Start a worker
   */
  startWorker(instance: WorkerInstance): Promise<void>;

  /**
   * Stop a worker gracefully
   */
  stopWorker(instance: WorkerInstance, options?: ShutdownOptions): Promise<void>;

  /**
   * Pause a worker
   */
  pauseWorker(instance: WorkerInstance): Promise<void>;

  /**
   * Resume a paused worker
   */
  resumeWorker(instance: WorkerInstance): Promise<void>;

  /**
   * Get worker metadata
   */
  getMetadata(instance: WorkerInstance): WorkerMetadata;

  /**
   * Update worker metadata
   */
  updateMetadata(instance: WorkerInstance, updates: Partial<WorkerMetadata>): void;
}

/**
 * Connection manager interface
 */
export interface IConnectionManager {
  /**
   * Get or create Redis connection
   */
  getConnection(config: ConnectionConfig): Promise<Redis>;

  /**
   * Check if connection is ready
   */
  isReady(): boolean;

  /**
   * Get connection health
   */
  getHealth(): Promise<{ connected: boolean; latencyMs?: number; error?: string }>;

  /**
   * Close connection
   */
  close(): Promise<void>;
}

/**
 * Worker registry interface
 */
export interface IWorkerRegistry {
  /**
   * Register a worker instance
   */
  register(instance: WorkerInstance): void;

  /**
   * Unregister a worker instance
   */
  unregister(queueName: string): void;

  /**
   * Get worker instance by queue name
   */
  get(queueName: string): WorkerInstance | undefined;

  /**
   * Get all registered workers
   */
  getAll(): WorkerInstance[];

  /**
   * Check if worker is registered
   */
  has(queueName: string): boolean;

  /**
   * Clear all workers
   */
  clear(): void;
}

/**
 * Health service interface
 */
export interface IHealthService {
  /**
   * Get overall health status
   */
  getHealthStatus(): Promise<HealthCheckResult>;

  /**
   * Check if system is healthy
   */
  isHealthy(): Promise<boolean>;

  /**
   * Start periodic health checks
   */
  startHealthLogging(intervalMs: number): void;

  /**
   * Stop health logging
   */
  stopHealthLogging(): void;
}

/**
 * Observability service interface
 */
export interface IObservabilityService {
  /**
   * Track job completion
   */
  trackJobCompleted(queueName: string, jobId: string, durationMs: number): void;

  /**
   * Track job failure
   */
  trackJobFailed(queueName: string, jobId: string, error: Error, attempts: number): void;

  /**
   * Track worker event
   */
  trackWorkerEvent(event: string, queueName: string, data?: Record<string, unknown>): void;

  /**
   * Track connection event
   */
  trackConnectionEvent(event: string, type: string, data?: Record<string, unknown>): void;
}

/**
 * Bootstrap service interface
 */
export interface IBootstrapService {
  /**
   * Bootstrap all workers
   */
  bootstrap(config: BootstrapConfig): Promise<BootstrapResult>;

  /**
   * Shutdown all workers
   */
  shutdown(options?: ShutdownOptions): Promise<void>;
}
