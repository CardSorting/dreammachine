/**
 * Video Export Configuration
 * Centralized configuration management with validation and environment-specific overrides
 */

import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../../video-coordination/shared/rendering/canvasConstants';

/**
 * Video encoding configuration
 */
export interface VideoEncodingConfig {
  width: number;
  height: number;
  fps: number;
  videoBitrate: number;
  audioBitrate: number;
  codec: string;
  audioCodec: string;
  keyframeInterval: number; // frames
}

/**
 * Default encoding configuration optimized for quality and performance
 */
export const DEFAULT_ENCODING_CONFIG: VideoEncodingConfig = {
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  fps: 30,
  videoBitrate: 6_000_000, // 6 Mbps
  audioBitrate: 128_000, // 128 kbps
  codec: 'avc1.4d002a', // Main Profile Level 4.2
  audioCodec: 'mp4a.40.2',
  keyframeInterval: 60, // 2 seconds at 30fps
};

/**
 * Validates encoding configuration
 */
export function validateConfig(config: Partial<VideoEncodingConfig>): VideoEncodingConfig {
  const validated: VideoEncodingConfig = {
    width: config.width ?? DEFAULT_ENCODING_CONFIG.width,
    height: config.height ?? DEFAULT_ENCODING_CONFIG.height,
    fps: config.fps ?? DEFAULT_ENCODING_CONFIG.fps,
    videoBitrate: config.videoBitrate ?? DEFAULT_ENCODING_CONFIG.videoBitrate,
    audioBitrate: config.audioBitrate ?? DEFAULT_ENCODING_CONFIG.audioBitrate,
    codec: config.codec ?? DEFAULT_ENCODING_CONFIG.codec,
    audioCodec: config.audioCodec ?? DEFAULT_ENCODING_CONFIG.audioCodec,
    keyframeInterval: config.keyframeInterval ?? DEFAULT_ENCODING_CONFIG.keyframeInterval,
  };

  // Validation checks
  if (validated.width <= 0 || validated.height <= 0) {
    throw new Error('Video dimensions must be positive');
  }
  if (validated.fps <= 0 || validated.fps > 120) {
    throw new Error('FPS must be between 1 and 120');
  }
  if (validated.videoBitrate <= 0) {
    throw new Error('Video bitrate must be positive');
  }
  if (validated.audioBitrate <= 0) {
    throw new Error('Audio bitrate must be positive');
  }
  if (validated.keyframeInterval <= 0) {
    throw new Error('Keyframe interval must be positive');
  }

  return validated;
}

/**
 * Creates configuration with environment-specific overrides
 */
export function createConfig(overrides?: Partial<VideoEncodingConfig>): VideoEncodingConfig {
  const isTestMode = typeof process !== 'undefined' && 
    (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true');

  // Apply test mode optimizations
  if (isTestMode) {
    return validateConfig({
      ...DEFAULT_ENCODING_CONFIG,
      ...overrides,
      // Reduce quality in test mode for faster execution
      videoBitrate: overrides?.videoBitrate ?? 1_000_000,
      audioBitrate: overrides?.audioBitrate ?? 64_000,
    });
  }

  return validateConfig({
    ...DEFAULT_ENCODING_CONFIG,
    ...overrides,
  });
}
