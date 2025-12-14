/**
 * Unified Progress Reporting System
 * Single source of truth for all progress reporting patterns
 * 
 * @module services/shared/progress
 */

// Core interface
export type { IProgressReporter, ProgressCallback, ProgressStage } from './UnifiedProgressReporter';

// Implementations
export { CallbackProgressReporter } from './CallbackProgressReporter';
export { NoOpProgressReporter } from './NoOpProgressReporter';
export { QueueProgressReporter } from './QueueProgressReporter';

// Adapters
export {
  ProgressAdapter,
  createProgressAdapter,
  wrapProgressCallback,
  createThrottledProgress,
  createStageAwareProgress,
  type StageConfig,
  type ThrottledProgressOptions,
} from './ProgressAdapter';
