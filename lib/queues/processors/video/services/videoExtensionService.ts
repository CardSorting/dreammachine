/**
 * Video Extension Service
 * @deprecated Video processing has been removed
 */

// Placeholder types since veo types no longer exist
interface VeoVideoExtensionConfig {
  extensionSeconds: number;
  prompt?: string;
  maxExtensions?: number;
}

// Placeholder class since VideoExtensionGenerator no longer exists
class VideoExtensionGenerator {
  async extendVideoMultiple(
    videoUri: string,
    prompts: string[],
    config: VeoVideoExtensionConfig,
    baseConfig?: any,
    options?: { onProgress?: (progress: number) => void }
  ): Promise<{ videoBlob: Blob; finalVideoUri?: string }> {
    throw new Error('Video extension has been removed');
  }
}
import {
  createExtensionConfig,
  createExtensionPrompts,
  PROGRESS_CALCULATORS,
} from '../config';

/**
 * Video extension result
 */
export interface VideoExtensionResult {
  readonly videoBlob: Blob;
  readonly finalVideoUri?: string;
}

/**
 * Extension progress callback
 */
export type ExtensionProgressCallback = (progress: number) => void;

/**
 * Extension configuration input
 */
export interface ExtensionConfigInput {
  readonly extensionSeconds: number;
  readonly prompt?: string;
  readonly maxExtensions?: number;
}

/**
 * Video Extension Service
 * Encapsulates video extension logic
 * Dependencies are required - no optional parameters for modern code
 */
export class VideoExtensionService {
  constructor(
    private readonly generator: VideoExtensionGenerator
  ) {}

  /**
   * Extend a video with the given configuration
   * @param videoUri - URI of the original video
   * @param extensionConfig - Extension configuration
   * @param onProgress - Optional progress callback
   * @returns Extended video blob and URI
   */
  async extendVideo(
    videoUri: string,
    extensionConfig: ExtensionConfigInput,
    onProgress?: ExtensionProgressCallback
  ): Promise<VideoExtensionResult> {
    // Create typed extension config
    const typedConfig: VeoVideoExtensionConfig = createExtensionConfig(extensionConfig);

    // Calculate extension count
    const extensionCount = PROGRESS_CALCULATORS.extensionCount(
      extensionConfig.extensionSeconds
    );

    // Create prompts array
    const prompts = createExtensionPrompts(extensionCount, extensionConfig.prompt);

    // Extend video
    const result = await this.generator.extendVideoMultiple(
      videoUri,
      prompts,
      typedConfig,
      undefined, // baseConfig
      {
        onProgress: (progress: number) => {
          onProgress?.(progress);
        },
      }
    );

    return {
      videoBlob: result.videoBlob,
      finalVideoUri: result.finalVideoUri,
    };
  }
}
