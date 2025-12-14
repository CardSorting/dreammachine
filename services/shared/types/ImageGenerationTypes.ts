/**
 * Unified Image Generation Types
 * Consolidates all image generation type definitions to eliminate duplication
 * 
 * @module services/shared/types/ImageGenerationTypes
 */

/**
 * Image format type
 * Used across all image generation contexts
 */
export type ImageFormat = 'portrait' | 'square';

/**
 * Job priority levels for queue-based generation
 */
export type JobPriority = 'high' | 'medium' | 'low';

/**
 * Job status states (BullMQ compatible)
 */
export type JobState = 'waiting' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused';

/**
 * Job progress stages
 */
export type JobProgressStage = 'queued' | 'generating' | 'processing' | 'complete';

/**
 * Base image generation parameters
 * Common parameters used across server and client contexts
 */
export interface BaseImageGenerationParams {
  /** The image prompt describing what to generate */
  readonly imagePrompt: string;
  /** Style modifier to apply to the prompt */
  readonly styleModifier: string;
  /** Output format */
  readonly format: ImageFormat;
}

/**
 * Queue-based image generation parameters
 * Extends base params with queue-specific fields
 */
export interface QueueImageGenerationParams extends BaseImageGenerationParams {
  /** Story ID for context and storage */
  readonly storyId: string;
  /** Page index within the story */
  readonly pageIndex: number;
  /** User ID for authorization */
  readonly userId: string;
  /** Job priority */
  readonly priority?: JobPriority;
}

/**
 * Image generation result (discriminated union)
 */
export type ImageGenerationResult = 
  | { readonly success: true; readonly imageUrl: string; readonly imageBase64?: string; readonly jobId?: string }
  | { readonly success: false; readonly error: string; readonly jobId?: string };

/**
 * Single image result from unified orchestrator
 */
export interface SingleImageResult {
  readonly success: boolean;
  readonly imageUrl?: string;
  readonly imageBase64?: string;
  readonly error?: string;
  readonly jobId?: string;
}

/**
 * Batch image generation statistics
 */
export interface ImageGenerationStats {
  readonly total: number;
  readonly successful: number;
  readonly failed: number;
  readonly failedPages: readonly number[];
  readonly jobIds?: readonly string[];
}

/**
 * Job progress information
 */
export interface JobProgress {
  readonly stage: JobProgressStage;
  readonly progress: number; // 0-100
  readonly message?: string;
}

/**
 * Image source type (discriminated union)
 */
export type ImageSource = 
  | { readonly type: 'url'; readonly url: string }
  | { readonly type: 'base64'; readonly data: string };

/**
 * Image source resolution result
 */
export interface ImageSourceResult {
  /** The resolved image data (URL or base64) */
  readonly imageData: string;
  /** The format of the image */
  readonly format: ImageFormat;
  /** Whether the image was generated (vs loaded from cache) */
  readonly wasGenerated: boolean;
  /** Cache key used for this image */
  readonly cacheKey: string;
  /** Source type (for type narrowing) */
  readonly sourceType?: 'url' | 'base64';
}

/**
 * Type guard to check if image data is a URL
 */
export function isImageUrl(imageData: string): boolean {
  return imageData.startsWith('http://') || imageData.startsWith('https://');
}

/**
 * Type guard to check if image data is base64
 */
export function isBase64Image(imageData: string): boolean {
  return !isImageUrl(imageData) && imageData.length > 0;
}

/**
 * Type guard to check if result is successful
 */
export function isSuccessfulResult(result: ImageGenerationResult): result is { success: true; imageUrl: string; imageBase64?: string; jobId?: string } {
  return result.success === true;
}

/**
 * Image dimensions by format
 */
export const FORMAT_DIMENSIONS: Record<ImageFormat, { width: number; height: number }> = {
  square: { width: 1024, height: 1024 },
  portrait: { width: 576, height: 1024 },
} as const;

/**
 * Get image dimensions for a given format
 */
export function getImageDimensions(format: ImageFormat): { width: number; height: number } {
  return FORMAT_DIMENSIONS[format];
}

/**
 * Get aspect ratio string for a format
 */
export function getAspectRatio(format: ImageFormat): string {
  return format === 'portrait' ? '9:16' : '1:1';
}
