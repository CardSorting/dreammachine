/**
 * Type definitions and configuration for ImageBufferService
 * 
 * @module services/imageBufferService/types
 */

import { Story } from '../../types';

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
 */
export const DEFAULT_CONFIG: Readonly<ImageBufferConfig> = {
  windowSize: 4,
  usePortrait: true,
  lookbackBuffer: 2,
  lookaheadBuffer: 2,
  isTestMode: false,
} as const;

/**
 * Image format type
 */
export type ImageFormat = 'portrait' | 'square';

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
