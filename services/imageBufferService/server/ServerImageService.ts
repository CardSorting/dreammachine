/**
 * Server-Side Image Generation Service
 * Re-exports unified ServerImageService from services/image-generation/server
 * 
 * @deprecated This file is kept for backward compatibility during migration.
 * Use services/image-generation/server/ServerImageService directly.
 * 
 * @module services/imageBufferService/server/ServerImageService
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Server image service can only be used on the server');
}

// Re-export from unified service location
export {
  ServerImageService,
  createServerImageService,
} from '../../image-generation/server/ServerImageService';

// Re-export types
export type {
  IServerImageService,
  ImageGenerationParams,
  ServerImageGenerationOptions,
  ImageGenerationResult,
} from '../../image-generation/server/interfaces';
