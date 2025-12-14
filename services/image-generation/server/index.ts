/**
 * Server-Side Image Generation Service
 * Unified exports for server-side image generation functionality
 * 
 * ⚠️ IMPORTANT: This module contains server-only code and should only be imported
 * in server-side code (Server Actions, API routes, Server Components).
 * 
 * @module services/image-generation/server
 */

// Services
export { ServerImageService, createServerImageService } from './ServerImageService';

// Service Pool (for high-performance job processing)
export { 
  getServerImageServicePool,
  getPooledServerImageService,
} from './ServicePool';

// Interfaces and types
export type {
  IServerImageService,
  ImageGenerationParams,
  ServerImageGenerationOptions,
  ImageGenerationResult,
} from './interfaces';
