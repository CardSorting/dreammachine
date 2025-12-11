/**
 * Server-Side Image Generation Service
 * Re-exports unified ServerImageService from services/image-generation/server
 * 
 * @deprecated This file is kept for backward compatibility during migration.
 * Use services/image-generation/server/ServerImageService directly.
 * 
 * @module services/imageBufferService/server/ServerImageService
 */

import 'server-only';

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
