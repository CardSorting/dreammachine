/**
 * Veo video generation configuration and defaults
 * Centralized configuration management following DRY principles
 */

import type { VeoVideoConfig } from '../types';

/**
 * Default configuration for text-to-video generation
 */
export const DEFAULT_TEXT_TO_VIDEO_CONFIG: VeoVideoConfig = {
  aspectRatio: "9:16",
  resolution: "720p",
  durationSeconds: "8",
  personGeneration: "allow_all"
};

/**
 * Default configuration for image-to-video generation
 */
export const DEFAULT_IMAGE_TO_VIDEO_CONFIG: VeoVideoConfig = {
  aspectRatio: "9:16",
  resolution: "720p",
  durationSeconds: "8",
  personGeneration: "allow_adult" // Required for image-to-video
};

/**
 * Default configuration for video extension
 */
export const DEFAULT_VIDEO_EXTENSION_CONFIG: VeoVideoConfig = {
  aspectRatio: "9:16",
  resolution: "720p",
  durationSeconds: "8", // Must be 8 for extension
  numberOfVideos: 1
};

/**
 * Merge user config with defaults
 */
export function mergeVeoConfig(
  defaults: VeoVideoConfig,
  userConfig?: VeoVideoConfig
): VeoVideoConfig {
  return { ...defaults, ...userConfig };
}

/**
 * Validate Veo configuration
 */
export function validateVeoConfig(config: VeoVideoConfig): void {
  if (config.aspectRatio && !["9:16", "16:9"].includes(config.aspectRatio)) {
    throw new Error(`Invalid aspect ratio: ${config.aspectRatio}`);
  }

  if (config.resolution && !["720p", "1080p"].includes(config.resolution)) {
    throw new Error(`Invalid resolution: ${config.resolution}`);
  }

  if (config.durationSeconds && !["4", "6", "8"].includes(config.durationSeconds)) {
    throw new Error(`Invalid duration: ${config.durationSeconds}`);
  }

  if (config.personGeneration && !["allow_all", "allow_adult", "dont_allow"].includes(config.personGeneration)) {
    throw new Error(`Invalid person generation setting: ${config.personGeneration}`);
  }
}

/**
 * Get Veo model name
 */
export function getVeoModelName(): string {
  return "veo-3.1-generate-preview";
}
