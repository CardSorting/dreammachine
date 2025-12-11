/**
 * Veo video generation service - Public API
 * Modern API using orchestration layer
 */

// Core exports
export { getVeoClient } from './core/veoClient';
export { pollOperation, pollOperationByName, waitForVideoUri, downloadVideoFromOperation } from './core/veoOperationManager';
export { 
  DEFAULT_TEXT_TO_VIDEO_CONFIG, 
  DEFAULT_IMAGE_TO_VIDEO_CONFIG,
  DEFAULT_VIDEO_EXTENSION_CONFIG,
  mergeVeoConfig,
  validateVeoConfig,
  getVeoModelName
} from './core/veoConfig';

// Orchestration layer (modern API)
export {
  getVideoGenerationOrchestrator,
  getRequestDeduplicator,
  getStaticVideoOrchestrator,
} from './orchestration';
export type {
  GenerationRequest,
  GenerationResult,
  BatchGenerationResult,
  BatchGenerationOptions,
  StaticOrchestrationOptions,
} from './orchestration/types';

// Generator classes (internal use by orchestrator, not recommended for direct use)
// These are kept for backward compatibility but should use orchestrator instead
export { TextToVideoGenerator } from './generators/textToVideoGenerator';
export { ImageToVideoGenerator } from './generators/imageToVideoGenerator';
export { VideoExtensionGenerator } from './generators/videoExtensionGenerator';
export { ReferenceImageGenerator } from './generators/referenceImageGenerator';
export { BaseVeoGenerator } from './generators/baseGenerator';

// Server-side services (use server)
export { downloadVideoFromUri } from './server/videoDownloadService';
export { getAudioBlobFromStorage, getAudioBlobFromId } from './server/audioStorageService';

// Client-side services (browser only)
export {
  AudioReplacementOrchestrator,
  createAudioReplacementOrchestrator,
} from './client/audioReplacementService';
export type { AudioReplacementDependencies } from './client/interfaces';

// Shared types
export type { AudioReplacementProgressCallback } from './shared/types';

// Type exports
export type {
  VeoVideoConfig,
  VeoOperation,
  VeoReferenceImage,
  VeoVideoExtensionConfig,
  VeoGenerationResult,
  VeoGenerationOptions,
} from './types';

// Poll operation by name (modern API)
export { pollOperationByName as pollVeoOperation } from './core/veoOperationManager';
