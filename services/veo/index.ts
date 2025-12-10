/**
 * Veo video generation service - Public API
 * Exports all Veo-related functionality following clean architecture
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

// Generator exports
export { TextToVideoGenerator, generateVideoFromPrompt } from './generators/textToVideoGenerator';
export { ImageToVideoGenerator, generateVideoFromImage } from './generators/imageToVideoGenerator';
export { VideoExtensionGenerator, extendVeoVideo } from './generators/videoExtensionGenerator';
export { ReferenceImageGenerator, generateVideoWithReferences } from './generators/referenceImageGenerator';
export { BaseVeoGenerator } from './generators/baseGenerator';

// Server-side services (use server)
export { downloadVideoFromUri } from './server/videoDownloadService';
export { getAudioBlobFromStorage, getAudioBlobFromId } from './server/audioStorageService';

// Client-side services (browser only)
export { replaceAudioTrack } from './client/audioReplacementService';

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
