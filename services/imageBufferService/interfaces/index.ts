/**
 * Image Buffer Service Interfaces
 * Exports all interfaces for client/server separation
 * 
 * @module services/imageBufferService/interfaces
 */

export type {
  IClientImageService,
  ImageGenerationParams,
  ImageGenerationOptions,
  JobStatus,
  ImageGenerationResult,
} from './IClientImageService';

export type {
  IServerImageService,
  ServerImageGenerationParams,
  ServerImageGenerationResult,
} from './IServerImageService';

export type {
  IUnifiedImageCache,
} from './IUnifiedImageCache';
