/**
 * Server-Side Image Generation Service Interface
 * Re-exports unified interfaces from services/image-generation/server
 * 
 * @deprecated This file is kept for backward compatibility during migration.
 * Use services/image-generation/server/interfaces directly.
 * 
 * @module services/imageBufferService/interfaces/IServerImageService
 */

// Re-export from unified service location
export type {
  IServerImageService,
  ImageGenerationParams,
  ServerImageGenerationOptions,
  ImageGenerationResult,
} from '../../image-generation/server/interfaces';

// Import for type aliases
import type {
  ImageGenerationParams,
  ImageGenerationResult,
} from '../../image-generation/server/interfaces';

// Legacy type aliases for backward compatibility (deprecated)
/** @deprecated Use ImageGenerationParams from services/image-generation/server/interfaces */
export type ServerImageGenerationParams = ImageGenerationParams;

/** @deprecated Use ImageGenerationResult from services/image-generation/server/interfaces */
export type ServerImageGenerationResult = ImageGenerationResult;
