/**
 * Shared types module
 * @module services/shared/types
 */

export {
  type ImageFormat,
  type JobPriority,
  type JobState,
  type JobProgressStage,
  type BaseImageGenerationParams,
  type QueueImageGenerationParams,
  type ImageGenerationResult,
  type SingleImageResult,
  type ImageGenerationStats,
  type JobProgress,
  type ImageSource,
  type ImageSourceResult,
  isImageUrl,
  isBase64Image,
  isSuccessfulResult,
  FORMAT_DIMENSIONS,
  getImageDimensions,
  getAspectRatio,
} from './ImageGenerationTypes';
