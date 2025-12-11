/**
 * Video Processing Module
 * Exports all video processing components
 * Modern exports - no factory functions, explicit dependencies only
 */

export { VideoProcessingOrchestrator } from './videoProcessingOrchestrator';
export type { VideoProcessingDependencies } from './videoProcessingOrchestrator';

export { VideoProgressService } from './services/progressService';
export { VideoExtensionService } from './services/videoExtensionService';
export type { VideoExtensionResult, ExtensionProgressCallback, ExtensionConfigInput } from './services/videoExtensionService';

export { VideoUploadService } from './services/videoUploadService';
export type { VideoUploadOptions } from './services/videoUploadService';

export { VideoCacheService } from './services/videoCacheService';
export type { CacheEntry, CacheKeyParams } from './services/videoCacheService';

export * from './config';
