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

// Server interfaces are now in image-generation/server
export type {
  IServerImageService,
  ImageGenerationParams as ServerImageGenerationParams,
  ImageGenerationResult as ServerImageGenerationResult,
  ServerImageGenerationOptions,
} from '../../image-generation/server/interfaces';

export type {
  IUnifiedImageCache,
} from './IUnifiedImageCache';
