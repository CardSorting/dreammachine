/**
 * Unified Configuration Provider
 * Replaces ALL config systems with a single unified implementation
 * Supports: VideoEncodingConfig, VeoVideoConfig, VeoVideoExtensionConfig, AudioReplacementConfig, FrameExtractionConfig
 */

import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../shared/rendering/canvasConstants';
import type {
  IConfigProvider,
  VideoEncodingConfig,
  VeoVideoConfig,
  VeoVideoExtensionConfig,
  AudioReplacementConfig,
  FrameExtractionConfig,
} from '../interfaces/IConfigProvider';

/**
 * Default video encoding configuration
 */
const DEFAULT_VIDEO_ENCODING_CONFIG: VideoEncodingConfig = {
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
 * Default Veo video configuration
 */
const DEFAULT_VEO_VIDEO_CONFIG: VeoVideoConfig = {
  aspectRatio: '9:16',
  resolution: '1080p',
  durationSeconds: '6',
  personGeneration: 'allow_all',
};

/**
 * Default video extension configuration
 */
const DEFAULT_VIDEO_EXTENSION_CONFIG: VeoVideoExtensionConfig = {
  extensionSeconds: 7,
  maxExtensions: 20,
};

/**
 * Default audio replacement configuration
 */
const DEFAULT_AUDIO_REPLACEMENT_CONFIG: AudioReplacementConfig = {
  audio: {
    codec: 'mp4a.40.2',
    bitrate: 128_000,
  },
  video: {
    codec: 'avc1.4d002a',
    bitrate: 6_000_000,
    fps: 30,
  },
  progress: {
    phases: {
      audioPrep: { start: 0, end: 10 },
      videoDecode: { start: 10, end: 40 },
      muxerSetup: { start: 40, end: 45 },
      audioEncode: { start: 45, end: 70 },
      videoEncode: { start: 70, end: 95 },
      finalize: { start: 95, end: 100 },
    },
  },
};

/**
 * Default frame extraction configuration
 */
const DEFAULT_FRAME_EXTRACTION_CONFIG: FrameExtractionConfig = {
  decoder: {
    maxQueueSize: 10,
    backpressureThreshold: 5,
  },
  progress: {
    phases: {
      initialization: { start: 0, end: 10 },
      decoding: { start: 10, end: 90 },
      finalization: { start: 90, end: 100 },
    },
  },
};

/**
 * Unified configuration provider implementation
 */
export class UnifiedConfigProvider implements IConfigProvider {
  private isTestMode: boolean;

  constructor() {
    this.isTestMode =
      typeof process !== 'undefined' &&
      (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true');
  }

  /**
   * Get video encoding configuration
   */
  getVideoEncodingConfig(overrides?: Partial<VideoEncodingConfig>): VideoEncodingConfig {
    const config: VideoEncodingConfig = {
      ...DEFAULT_VIDEO_ENCODING_CONFIG,
      ...overrides,
    };

    // Apply test mode optimizations
    if (this.isTestMode) {
      config.videoBitrate = overrides?.videoBitrate ?? 1_000_000;
      config.audioBitrate = overrides?.audioBitrate ?? 64_000;
    }

    // Validate
    this.validateVideoEncodingConfig(config);
    return config;
  }

  /**
   * Get Veo video configuration
   */
  getVeoVideoConfig(overrides?: Partial<VeoVideoConfig>): VeoVideoConfig {
    return {
      ...DEFAULT_VEO_VIDEO_CONFIG,
      ...overrides,
    };
  }

  /**
   * Get video extension configuration
   */
  getVideoExtensionConfig(overrides?: Partial<VeoVideoExtensionConfig>): VeoVideoExtensionConfig {
    return {
      ...DEFAULT_VIDEO_EXTENSION_CONFIG,
      ...overrides,
    };
  }

  /**
   * Get audio replacement configuration
   */
  getAudioReplacementConfig(overrides?: Partial<AudioReplacementConfig>): AudioReplacementConfig {
    const config: AudioReplacementConfig = {
      ...DEFAULT_AUDIO_REPLACEMENT_CONFIG,
      ...overrides,
    };

    // Merge progress phases if provided
    if (overrides?.progress?.phases) {
      config.progress = {
        phases: {
          ...DEFAULT_AUDIO_REPLACEMENT_CONFIG.progress.phases,
          ...overrides.progress.phases,
        },
      };
    }

    return config;
  }

  /**
   * Get frame extraction configuration
   */
  getFrameExtractionConfig(overrides?: Partial<FrameExtractionConfig>): FrameExtractionConfig {
    const config: FrameExtractionConfig = {
      ...DEFAULT_FRAME_EXTRACTION_CONFIG,
      ...overrides,
    };

    // Merge progress phases if provided
    if (overrides?.progress?.phases) {
      config.progress = {
        phases: {
          ...DEFAULT_FRAME_EXTRACTION_CONFIG.progress.phases,
          ...overrides.progress.phases,
        },
      };
    }

    return config;
  }

  /**
   * Validate video encoding configuration
   */
  private validateVideoEncodingConfig(config: VideoEncodingConfig): void {
    if (config.width <= 0 || config.height <= 0) {
      throw new Error('Video dimensions must be positive');
    }
    if (config.fps <= 0 || config.fps > 120) {
      throw new Error('FPS must be between 1 and 120');
    }
    if (config.videoBitrate <= 0) {
      throw new Error('Video bitrate must be positive');
    }
    if (config.audioBitrate <= 0) {
      throw new Error('Audio bitrate must be positive');
    }
    if (config.keyframeInterval <= 0) {
      throw new Error('Keyframe interval must be positive');
    }
  }
}
