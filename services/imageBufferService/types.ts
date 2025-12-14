/**
 * Type definitions and configuration for ImageBufferService
 * Comprehensive type definitions with discriminated unions for better type safety
 * 
 * Uses unified memory configuration from shared module for consistency
 * 
 * @module services/imageBufferService/types
 */

import { Story } from '../../types';
import { BufferConfig } from '../shared/memory';

/**
 * Configuration options for ImageBufferService
 */
export interface ImageBufferConfig {
  /** Number of images to prefetch ahead of current index */
  readonly windowSize: number;
  /** Whether to use portrait (9:16) images for video export */
  readonly usePortrait: boolean;
  /** Number of images to keep behind current index for crossfades */
  readonly lookbackBuffer: number;
  /** Number of images to keep ahead beyond window size */
  readonly lookaheadBuffer: number;
  /** Whether test mode is enabled (for faster test execution) */
  readonly isTestMode: boolean;
}

/**
 * Default configuration values
 * Uses centralized BufferConfig from memory module for consistency
 * Total cached images = windowSize + lookbackBuffer + lookaheadBuffer = 5
 */
export const DEFAULT_CONFIG: Readonly<ImageBufferConfig> = {
  windowSize: BufferConfig.windowSize,
  usePortrait: true,
  lookbackBuffer: BufferConfig.lookbackBuffer,
  lookaheadBuffer: BufferConfig.lookaheadBuffer,
  isTestMode: false,
} as const;

/**
 * Image format type
 */
export type ImageFormat = 'portrait' | 'square';

/**
 * Image source type (discriminated union)
 */
export type ImageSource = 
  | { type: 'url'; url: string }
  | { type: 'base64'; data: string };

/**
 * Image source resolution result
 */
export interface ImageSourceResult {
  /** The resolved image data (URL or base64) */
  imageData: string;
  /** The format of the image */
  format: ImageFormat;
  /** Whether the image was generated (vs loaded from cache) */
  wasGenerated: boolean;
  /** Cache key used for this image */
  cacheKey: string;
  /** Source type (for type narrowing) */
  sourceType?: 'url' | 'base64';
}

/**
 * Cache key generation options
 */
export interface CacheKeyOptions {
  /** Page index */
  index: number;
  /** Image prompt (used for cache key uniqueness) */
  imagePrompt: string;
  /** Image format */
  format: ImageFormat;
}

/**
 * Job priority levels
 */
export type JobPriority = 'high' | 'medium' | 'low';

/**
 * Image generation request parameters
 */
export interface ImageGenerationRequest {
  storyId: string;
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string;
  format: ImageFormat;
  priority?: JobPriority;
}

/**
 * Image generation result (discriminated union)
 */
export type ImageGenerationResult = 
  | { success: true; imageUrl: string; imageBase64?: string; jobId: string }
  | { success: false; error: string; jobId?: string };

/**
 * Job status states
 */
export type JobStatusState = 'waiting' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused';

/**
 * Job progress stage
 */
export type JobProgressStage = 'queued' | 'generating' | 'processing' | 'complete';

/**
 * Job progress information
 */
export interface JobProgress {
  stage: JobProgressStage;
  progress: number; // 0-100
  message?: string;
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
