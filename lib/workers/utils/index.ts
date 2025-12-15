/**
 * Worker Utilities
 * 
 * Centralized utility functions for worker infrastructure
 * 
 * @module lib/workers/utils
 */

// Validators
export {
  validateWorkerConfig,
  validateConnectionConfig,
  validateWorkerOptions,
  validateRedisUrl,
} from './validators';

// Transformers
export {
  createDefaultMetadata,
  createDefaultStats,
  mergeWorkerOptions,
  calculateAverageProcessingTime,
  updateStatsOnJobCompletion,
  updateStatsOnJobFailure,
  maskSensitiveUrl,
  formatDuration,
} from './transformers';

// Errors
export {
  WorkerError,
  WorkerConfigError,
  WorkerLifecycleError,
  ConnectionError,
  BootstrapError,
  formatErrorForLogging,
  isRetryableError,
} from './errors';
