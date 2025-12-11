/**
 * Video Extension Service Interface
 */

/**
 * Extension configuration input
 */
export interface ExtensionConfigInput {
  readonly extensionSeconds: number;
  readonly prompt?: string;
  readonly maxExtensions?: number;
}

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
 * Video extension service interface
 */
export interface IVideoExtensionService {
  /**
   * Extend a video with the given configuration
   * @param videoUri - URI of the original video
   * @param extensionConfig - Extension configuration
   * @param onProgress - Optional progress callback
   * @returns Extended video blob and URI
   */
  extendVideo(
    videoUri: string,
    extensionConfig: ExtensionConfigInput,
    onProgress?: ExtensionProgressCallback
  ): Promise<VideoExtensionResult>;
}
