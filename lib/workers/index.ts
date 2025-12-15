/**
 * Workers Module
 * 
 * Provides shared utilities for BullMQ worker management.
 * Refactored with centralized services, utilities, hooks, and observability.
 * 
 * @module lib/workers
 */

// ============================================================================
// Logger
// ============================================================================
export { createLogger, workerLogger, webLogger } from './logger';
export type { LogLevel, LogContext, LogEntry } from './logger';

// ============================================================================
// Bootstrap
// ============================================================================
export { bootstrapWorkers, getHealthService } from './bootstrap';

// ============================================================================
// HTTP Health server (for worker process)
// ============================================================================
export { createHealthServer, stopHealthServer } from './http-health';
export type { HealthServerConfig } from './http-health';

// ============================================================================
// Core Types & Interfaces
// ============================================================================
export type {
  WorkerMetadata,
  WorkerStats,
  WorkerConfig,
  WorkerInstance,
  ConnectionConfig,
  ShutdownOptions,
  HealthCheckResult,
  BootstrapResult,
  BootstrapConfig,
  WorkerHealthStatus,
  RedisHealthStatus,
  WorkerMetrics,
} from './core/types';
export { WorkerLifecycleState } from './core/types';

export type {
  IWorkerLifecycleManager,
  IConnectionManager,
  IWorkerRegistry,
  IHealthService,
  IObservabilityService,
  IBootstrapService,
} from './core/interfaces';

// ============================================================================
// Services
// ============================================================================
export {
  WorkerLifecycleService,
  WorkerRegistry,
  ConnectionService,
  ObservabilityService,
  HealthService,
  BootstrapService,
} from './services';

// ============================================================================
// Utilities
// ============================================================================
export {
  // Validators
  validateWorkerConfig,
  validateConnectionConfig,
  validateWorkerOptions,
  validateRedisUrl,
  // Transformers
  createDefaultMetadata,
  createDefaultStats,
  mergeWorkerOptions,
  calculateAverageProcessingTime,
  updateStatsOnJobCompletion,
  updateStatsOnJobFailure,
  maskSensitiveUrl,
  formatDuration,
  // Errors
  WorkerError,
  WorkerConfigError,
  WorkerLifecycleError,
  ConnectionError,
  BootstrapError,
  formatErrorForLogging,
  isRetryableError,
} from './utils';

// ============================================================================
// Hooks
// ============================================================================
export { useWorkerLifecycle, useBootstrap } from './hooks';

// ============================================================================
// Shutdown
// ============================================================================
export { setupShutdownHandlers } from './shutdown';
