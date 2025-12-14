/**
 * Shared Services Module
 * Unified exports for all shared utilities across the application
 * 
 * @module services/shared
 */

// Error handling utilities
export {
  VideoGenerationError,
  AudioAnalysisError,
  StoryGenerationError,
  ImageGenerationError,
  BatchImageGenerationError,
  VideoRenderingError,
  QueueOperationError,
  extractVideoGenerationErrorMessage,
  extractErrorMessage,
  isRecoverableError,
  createVideoGenerationError,
  createSerializableError,
  mapServerErrorToClientMessage,
  type ErrorContext,
} from './errors/VideoGenerationErrors';

// Logging utilities
export {
  ImageGenerationLogger,
  loggers,
  createLogger,
  withTiming,
  type IImageGenerationLogger,
  type ImageGenerationLogContext,
  type LogLevel,
} from './logging';

// Storage utilities
export {
  uploadImageToPermanentStorage,
  batchUploadImages,
  isReplicateUrl,
  needsPermanentStorage,
  type ImageUploadOptions,
  type ImageUploadResult,
} from './storage';

// Type definitions
export {
  type ImageFormat,
  type JobPriority,
  type JobState,
  type JobProgressStage,
  type BaseImageGenerationParams,
  type QueueImageGenerationParams,
  type ImageGenerationResult,
  type SingleImageResult,
  type ImageGenerationStats,
  type JobProgress,
  type ImageSource,
  type ImageSourceResult,
  isImageUrl,
  isBase64Image,
  isSuccessfulResult,
  FORMAT_DIMENSIONS,
  getImageDimensions,
  getAspectRatio,
} from './types';

// Progress reporting
export { NoOpProgressReporter } from './progress/NoOpProgressReporter';
export { QueueProgressReporter } from './progress/QueueProgressReporter';
export { CallbackProgressReporter } from './progress/CallbackProgressReporter';
export type { IProgressReporter } from './progress/UnifiedProgressReporter';

// Tracking utilities
export {
  StoryImageTracker,
  getStoryImageTracker,
  type ImageCompletionStatus,
  type StoryCompletionStatus,
} from './tracking';

// Deduplication utilities
export {
  JobDeduplicator,
  getJobDeduplicator,
  generateDeduplicationKey,
  type DeduplicationResult,
} from './deduplication';
