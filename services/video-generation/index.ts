/**
 * Video Generation Service
 * Exports for video generation functionality
 * 
 * ⚠️ IMPORTANT: This service is server-only due to GeminiService dependencies.
 * Use through server actions or API routes, not directly in client components.
 */

// Server-only exports - use through server actions
export {
  VideoGenerationService,
  createVideoGenerationService,
  generateVideoFromAudio,
} from './VideoGenerationService';

// Types are client-safe
export type {
  VideoGenerationInput,
  VideoGenerationResult,
  VideoGenerationOptions,
} from './VideoGenerationService';
