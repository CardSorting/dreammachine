/**
 * Configuration for audio replacement operations
 * Centralized configuration management with validation
 */

/**
 * Audio replacement configuration
 */
export interface AudioReplacementConfig {
  audio: {
    bitrate: number;
    codec: string;
  };
  video: {
    bitrate: number;
    codec: string;
    fps: number;
  };
  progress: {
    phases: {
      audioPrep: { start: number; end: number };
      videoDecode: { start: number; end: number };
      muxerSetup: { start: number; end: number };
      audioEncode: { start: number; end: number };
      videoEncode: { start: number; end: number };
      finalize: { start: number; end: number };
    };
  };
}

/**
 * Default audio replacement configuration
 */
export const DEFAULT_AUDIO_REPLACEMENT_CONFIG: AudioReplacementConfig = {
  audio: {
    bitrate: 128_000, // 128 kbps
    codec: 'mp4a.40.2', // AAC-LC
  },
  video: {
    bitrate: 6_000_000, // 6 Mbps
    codec: 'avc1.4d002a', // H.264 Main Profile Level 4.2
    fps: 30,
  },
  progress: {
    phases: {
      audioPrep: { start: 0, end: 5 },
      videoDecode: { start: 5, end: 60 },
      muxerSetup: { start: 60, end: 65 },
      audioEncode: { start: 65, end: 70 },
      videoEncode: { start: 70, end: 95 },
      finalize: { start: 95, end: 100 },
    },
  },
};

/**
 * Validates audio replacement configuration
 */
export function validateConfig(
  config: Partial<AudioReplacementConfig>
): AudioReplacementConfig {
  const validated = {
    ...DEFAULT_AUDIO_REPLACEMENT_CONFIG,
    ...config,
    audio: {
      ...DEFAULT_AUDIO_REPLACEMENT_CONFIG.audio,
      ...config.audio,
    },
    video: {
      ...DEFAULT_AUDIO_REPLACEMENT_CONFIG.video,
      ...config.video,
    },
    progress: {
      ...DEFAULT_AUDIO_REPLACEMENT_CONFIG.progress,
      ...config.progress,
      phases: {
        ...DEFAULT_AUDIO_REPLACEMENT_CONFIG.progress.phases,
        ...config.progress?.phases,
      },
    },
  };

  // Validate audio configuration
  if (validated.audio.bitrate <= 0) {
    throw new Error('Audio bitrate must be greater than 0');
  }
  if (!validated.audio.codec) {
    throw new Error('Audio codec must be specified');
  }

  // Validate video configuration
  if (validated.video.bitrate <= 0) {
    throw new Error('Video bitrate must be greater than 0');
  }
  if (!validated.video.codec) {
    throw new Error('Video codec must be specified');
  }
  if (validated.video.fps <= 0) {
    throw new Error('Video FPS must be greater than 0');
  }

  // Validate progress phases
  const phases = validated.progress.phases;
  const phaseOrder = [
    'audioPrep',
    'videoDecode',
    'muxerSetup',
    'audioEncode',
    'videoEncode',
    'finalize',
  ] as const;

  for (let i = 0; i < phaseOrder.length; i++) {
    const phase = phases[phaseOrder[i]];
    if (phase.start < 0 || phase.start > 100) {
      throw new Error(
        `Progress phase ${phaseOrder[i]} start must be between 0 and 100`
      );
    }
    if (phase.end < 0 || phase.end > 100) {
      throw new Error(
        `Progress phase ${phaseOrder[i]} end must be between 0 and 100`
      );
    }
    if (phase.start >= phase.end) {
      throw new Error(
        `Progress phase ${phaseOrder[i]} start must be less than end`
      );
    }
    if (i > 0 && phase.start < phases[phaseOrder[i - 1]].end) {
      throw new Error(
        `Progress phase ${phaseOrder[i]} overlaps with previous phase`
      );
    }
  }

  if (phases.finalize.end !== 100) {
    throw new Error('Finalize phase must end at 100');
  }

  return validated;
}

/**
 * Get configuration with optional overrides
 */
export function getConfig(
  overrides?: Partial<AudioReplacementConfig>
): AudioReplacementConfig {
  if (!overrides) {
    return DEFAULT_AUDIO_REPLACEMENT_CONFIG;
  }
  return validateConfig(overrides);
}
