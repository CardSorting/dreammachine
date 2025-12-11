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

// Client-side Image Generation Service (for job submission)
export {
  ImageGenerationService,
  type ImageGenerationParams,
  type ImageGenerationOptions,
  type ImageGenerationResult,
} from './ImageGenerationService';
