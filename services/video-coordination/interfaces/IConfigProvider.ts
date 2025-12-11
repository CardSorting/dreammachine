/**
 * Unified Configuration Provider Interface
 * Replaces all config systems with a single unified interface
 */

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
  keyframeInterval: number;
}

/**
 * Audio replacement configuration
 */
export interface AudioReplacementConfig {
  audio: {
    codec: string;
    bitrate: number;
  };
  video: {
    codec: string;
    bitrate: number;
    fps: number;
  };
  progress: {
    phases: Record<string, { start: number; end: number }>;
  };
}

/**
 * Frame extraction configuration
 */
export interface FrameExtractionConfig {
  decoder: {
    maxQueueSize: number;
    backpressureThreshold: number;
  };
  progress: {
    phases: Record<string, { start: number; end: number }>;
  };
}

/**
 * Unified configuration provider interface
 * Replaces: VideoEncodingConfig, AudioReplacementConfig, FrameExtractionConfig
 */
export interface IConfigProvider {
  /**
   * Get video encoding configuration
   */
  getVideoEncodingConfig(overrides?: Partial<VideoEncodingConfig>): VideoEncodingConfig;

  /**
   * Get audio replacement configuration
   */
  getAudioReplacementConfig(overrides?: Partial<AudioReplacementConfig>): AudioReplacementConfig;

  /**
   * Get frame extraction configuration
   */
  getFrameExtractionConfig(overrides?: Partial<FrameExtractionConfig>): FrameExtractionConfig;
}
