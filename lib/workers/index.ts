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
// Health monitoring (backward compatibility)
// ============================================================================
export { workerHealthService } from './health';
export type {
  WorkerHealthStatus,
  RedisHealthStatus,
  HealthStatus,
  WorkerMetrics,
} from './health';

// ============================================================================
// HTTP Health server (for worker process)
// ============================================================================
export { createHealthServer, stopHealthServer } from './http-health';
export type { HealthServerConfig } from './http-health';

// ============================================================================
// Bootstrap (backward compatibility)
// ============================================================================
export {
  bootstrapWorkers,
  setupShutdownHandlers,
  createBullMQRedisConnection,
  waitForRedisReady,
  createWorker,
  getHealthService,
} from './bootstrap';
export type {
  BootstrapResult,
  BootstrapConfig,
} from './bootstrap';

// ============================================================================
// Core Types & Interfaces
// ============================================================================
export type {
  WorkerLifecycleState,
  WorkerMetadata,
  WorkerStats,
  WorkerConfig,
  WorkerInstance,
  ConnectionConfig,
  ShutdownOptions,
  HealthCheckResult,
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
