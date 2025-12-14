/**
 * Workers Module
 * 
 * Provides shared utilities for BullMQ worker management.
 * 
 * @module lib/workers
 */

// Logger
export { createLogger, workerLogger, webLogger } from './logger';
export type { LogLevel, LogContext, LogEntry } from './logger';

// Health monitoring
export { workerHealthService } from './health';
export type {
  WorkerHealthStatus,
  RedisHealthStatus,
  HealthStatus,
  WorkerMetrics,
} from './health';

// HTTP Health server (for worker process)
export { createHealthServer, stopHealthServer } from './http-health';
export type { HealthServerConfig } from './http-health';

// Bootstrap
export {
  bootstrapWorkers,
  setupShutdownHandlers,
  createBullMQRedisConnection,
  waitForRedisReady,
  createWorker,
} from './bootstrap';
export type {
  WorkerDefinition,
  BootstrapResult,
  BootstrapConfig,
} from './bootstrap';

