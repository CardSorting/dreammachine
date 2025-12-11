/**
 * Video Export Validation Utilities
 * Validation functions for video export configuration and data
 */

import { VideoEncodingConfig } from '../../services/video-export/core/VideoExportConfig';

/**
 * Validate video encoding configuration
 */
export function validateVideoConfig(config: Partial<VideoEncodingConfig>): void {
  if (config.width !== undefined && (config.width <= 0 || !Number.isInteger(config.width))) {
    throw new Error('Video width must be a positive integer');
  }
  if (config.height !== undefined && (config.height <= 0 || !Number.isInteger(config.height))) {
    throw new Error('Video height must be a positive integer');
  }
  if (config.fps !== undefined && (config.fps <= 0 || config.fps > 120)) {
    throw new Error('FPS must be between 1 and 120');
  }
  if (config.videoBitrate !== undefined && config.videoBitrate <= 0) {
    throw new Error('Video bitrate must be positive');
  }
  if (config.audioBitrate !== undefined && config.audioBitrate <= 0) {
    throw new Error('Audio bitrate must be positive');
  }
  if (config.keyframeInterval !== undefined && config.keyframeInterval <= 0) {
    throw new Error('Keyframe interval must be positive');
  }
}

/**
 * Validate WebCodecs API support
 */
export function validateWebCodecsSupport(): void {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
    throw new Error('WebCodecs API not supported in this environment');
  }
}

/**
 * Validate audio buffer
 */
export function validateAudioBuffer(audioBuffer: AudioBuffer): boolean {
  if (!audioBuffer) {
    return false;
  }
  if (audioBuffer.sampleRate <= 0) {
    return false;
  }
  if (audioBuffer.length <= 0) {
    return false;
  }
  if (audioBuffer.numberOfChannels <= 0) {
    return false;
  }
  return true;
}
