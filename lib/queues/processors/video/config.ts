/**
 * Configuration and constants for video processing
 * @deprecated Video processing has been removed
 */

// Placeholder type since VeoVideoExtensionConfig no longer exists
interface VeoVideoExtensionConfig {
  extensionSeconds: number;
  prompt?: string;
  maxExtensions?: number;
}

/**
 * Progress stage definitions for video processing
 */
export const PROGRESS_STAGES = {
  EXTENDING: {
    stage: 'extending' as const,
    progress: 10,
  },
  EXTRACTING: {
    stage: 'extracting' as const,
    progress: 30,
  },
  REPLACING_AUDIO: {
    stage: 'replacing-audio' as const,
    progress: 50,
  },
  UPLOADING: {
    stage: 'uploading' as const,
    progress: 85,
  },
  COMPLETE: {
    stage: 'complete' as const,
    progress: 100,
  },
} as const;

/**
 * Video extension constants
 */
export const EXTENSION_CONSTANTS = {
  /** Seconds per extension (Veo API limitation) */
  SECONDS_PER_EXTENSION: 7,
  /** Maximum number of extensions allowed */
  MAX_EXTENSIONS: 20,
  /** Maximum total extension seconds */
  MAX_EXTENSION_SECONDS: 140,
  /** Default prompt for video extension */
  DEFAULT_EXTENSION_PROMPT: 'Continue the video seamlessly',
} as const;

/**
 * Progress calculation helpers
 */
export const PROGRESS_CALCULATORS = {
  /**
   * Calculate progress for extension phase
   * @param baseProgress - Starting progress (e.g., 10)
   * @param extensionProgress - Extension progress (0-100)
   * @param range - Progress range for extension phase (e.g., 0.6 for 60%)
   * @returns Calculated progress value
   */
  extensionProgress(
    baseProgress: number,
    extensionProgress: number,
    range: number
  ): number {
    return baseProgress + (extensionProgress * range);
  },

  /**
   * Calculate extension count from seconds
   */
  extensionCount(extensionSeconds: number): number {
    return Math.ceil(extensionSeconds / EXTENSION_CONSTANTS.SECONDS_PER_EXTENSION);
  },
} as const;

/**
 * Extension config input
 */
export interface ExtensionConfigInput {
  readonly extensionSeconds: number;
  readonly prompt?: string;
  readonly maxExtensions?: number;
}

/**
 * Create extension config with defaults
 * Uses nullish coalescing for modern default handling
 */
export function createExtensionConfig(
  config: ExtensionConfigInput
): VeoVideoExtensionConfig {
  return {
    extensionSeconds: config.extensionSeconds,
    prompt: config.prompt ?? EXTENSION_CONSTANTS.DEFAULT_EXTENSION_PROMPT,
    maxExtensions: config.maxExtensions ?? EXTENSION_CONSTANTS.MAX_EXTENSIONS,
  };
}

/**
 * Create prompts array for multiple extensions
 * Uses nullish coalescing for modern default handling
 */
export function createExtensionPrompts(
  extensionCount: number,
  prompt?: string
): string[] {
  const extensionPrompt = prompt ?? EXTENSION_CONSTANTS.DEFAULT_EXTENSION_PROMPT;
  return Array(extensionCount).fill(extensionPrompt);
}
