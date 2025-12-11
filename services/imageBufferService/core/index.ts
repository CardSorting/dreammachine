/**
 * Image Generation Core Services
 * Centralized exports for all core image generation services
 * 
 * @module services/imageBufferService/core
 */

// Replicate Client Service
export {
  getReplicateClient,
  resetReplicateClient,
} from './ReplicateClientService';

// Image Generation Core Utilities
export {
  buildImagePrompt,
  getImageDimensions,
  getAspectRatio,
  extractImageUrl,
  buildReplicateInput,
  type ReplicateImageInput,
} from './ImageGenerationCore';

// Rate Limiter Service
export {
  getImageGenerationRateLimiter,
  resetImageGenerationRateLimiter,
  getRateLimiterStats,
} from './RateLimiterService';

// Image Generation Utils (re-exports for convenience)
export {
  withTimeout,
  isAborted,
  pollUntil,
  sleep,
  urlToBase64,
  validateImagePrompt,
  validateImageFormat,
  retryWithBackoff,
  formatImagePrompt, // Deprecated, use buildImagePrompt
  getImageDimensions as getImageDimensionsUtil, // Deprecated, use getImageDimensions from ImageGenerationCore
} from './ImageGenerationUtils';

// Note: Client-side Image Generation Service has been moved to:
// - services/imageBufferService/client/ClientImageService
// - Use ImageServiceFactory.getClientImageService() or getImageGenerationService() from factories
