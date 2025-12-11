/**
 * Configuration for video frame extraction operations
 * Centralized configuration management with validation
 */

/**
 * Frame extraction configuration
 */
export interface FrameExtractionConfig {
  decoder: {
    queueThreshold: number;
    backpressureDelayMs: number;
    hardwareAcceleration: 'prefer-hardware' | 'prefer-software' | 'no-preference';
    optimizeForLatency: boolean;
  };
  progress: {
    reportInterval: number;
    initializationStart: number;
    initializationEnd: number;
    decodingStart: number;
    decodingEnd: number;
  };
}

/**
 * Default frame extraction configuration
 */
export const DEFAULT_FRAME_EXTRACTION_CONFIG: FrameExtractionConfig = {
  decoder: {
    queueThreshold: 5,
    backpressureDelayMs: 10,
    hardwareAcceleration: 'prefer-hardware',
    optimizeForLatency: false,
  },
  progress: {
    reportInterval: 30,
    initializationStart: 5,
    initializationEnd: 10,
    decodingStart: 10,
    decodingEnd: 80,
  },
};

/**
 * Validates frame extraction configuration
 */
export function validateFrameExtractionConfig(
  config: Partial<FrameExtractionConfig>
): FrameExtractionConfig {
  const validated = {
    ...DEFAULT_FRAME_EXTRACTION_CONFIG,
    ...config,
    decoder: {
      ...DEFAULT_FRAME_EXTRACTION_CONFIG.decoder,
      ...config.decoder,
    },
    progress: {
      ...DEFAULT_FRAME_EXTRACTION_CONFIG.progress,
      ...config.progress,
    },
  };

  // Validate decoder configuration
  if (validated.decoder.queueThreshold < 0) {
    throw new Error('Decoder queue threshold must be non-negative');
  }
  if (validated.decoder.backpressureDelayMs < 0) {
    throw new Error('Backpressure delay must be non-negative');
  }

  // Validate progress configuration
  if (validated.progress.reportInterval <= 0) {
    throw new Error('Progress report interval must be greater than 0');
  }
  if (
    validated.progress.initializationStart < 0 ||
    validated.progress.initializationStart > 100
  ) {
    throw new Error('Initialization start must be between 0 and 100');
  }
  if (
    validated.progress.initializationEnd < 0 ||
    validated.progress.initializationEnd > 100
  ) {
    throw new Error('Initialization end must be between 0 and 100');
  }
  if (
    validated.progress.decodingStart < 0 ||
    validated.progress.decodingStart > 100
  ) {
    throw new Error('Decoding start must be between 0 and 100');
  }
  if (
    validated.progress.decodingEnd < 0 ||
    validated.progress.decodingEnd > 100
  ) {
    throw new Error('Decoding end must be between 0 and 100');
  }
  if (validated.progress.initializationStart >= validated.progress.initializationEnd) {
    throw new Error('Initialization start must be less than end');
  }
  if (validated.progress.decodingStart >= validated.progress.decodingEnd) {
    throw new Error('Decoding start must be less than end');
  }
  if (validated.progress.initializationEnd > validated.progress.decodingStart) {
    throw new Error('Initialization end must not exceed decoding start');
  }

  return validated;
}

/**
 * Get configuration with optional overrides
 */
export function getFrameExtractionConfig(
  overrides?: Partial<FrameExtractionConfig>
): FrameExtractionConfig {
  if (!overrides) {
    return DEFAULT_FRAME_EXTRACTION_CONFIG;
  }
  return validateFrameExtractionConfig(overrides);
}
