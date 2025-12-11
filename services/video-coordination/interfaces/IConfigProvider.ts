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
 * Veo video configuration
 */
export interface VeoVideoConfig {
  aspectRatio?: '9:16' | '16:9';
  resolution?: '720p' | '1080p';
  durationSeconds?: '4' | '6' | '8';
  negativePrompt?: string;
  personGeneration?: 'allow_all' | 'allow_adult' | 'dont_allow';
  numberOfVideos?: number;
}

/**
 * Video extension configuration
 */
export interface VeoVideoExtensionConfig {
  extensionSeconds: number;
  prompt?: string;
  maxExtensions?: number;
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
 * Replaces: VideoEncodingConfig, VeoVideoConfig, VeoVideoExtensionConfig, AudioReplacementConfig, FrameExtractionConfig
 */
export interface IConfigProvider {
  /**
   * Get video encoding configuration
   */
  getVideoEncodingConfig(overrides?: Partial<VideoEncodingConfig>): VideoEncodingConfig;

  /**
   * Get Veo video configuration
   */
  getVeoVideoConfig(overrides?: Partial<VeoVideoConfig>): VeoVideoConfig;

  /**
   * Get video extension configuration
   */
  getVideoExtensionConfig(overrides?: Partial<VeoVideoExtensionConfig>): VeoVideoExtensionConfig;

  /**
   * Get audio replacement configuration
   */
  getAudioReplacementConfig(overrides?: Partial<AudioReplacementConfig>): AudioReplacementConfig;

  /**
   * Get frame extraction configuration
   */
  getFrameExtractionConfig(overrides?: Partial<FrameExtractionConfig>): FrameExtractionConfig;
}
