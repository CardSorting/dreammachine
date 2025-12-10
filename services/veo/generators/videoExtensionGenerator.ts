/**
 * Video extension generator
 * Extends Veo videos beyond 8 seconds (up to 20 extensions, 7 seconds each)
 */

import { BaseVeoGenerator } from './baseGenerator';
import { DEFAULT_VIDEO_EXTENSION_CONFIG, mergeVeoConfig, validateVeoConfig } from '../core/veoConfig';
import { pollOperation, downloadVideoFromOperation } from '../core/veoOperationManager';
import { getVeoClient } from '../core/veoClient';
import type { VeoVideoConfig, VeoVideoExtensionConfig } from '../types';

export class VideoExtensionGenerator extends BaseVeoGenerator {
  /**
   * Extend a Veo video
   * @param videoUri - URI of the original Veo video (must be from a previous Veo generation)
   * @param prompt - Optional prompt for the extension
   * @param extensionConfig - Extension configuration
   * @param baseConfig - Base video configuration
   */
  async extendVideo(
    videoUri: string,
    prompt: string,
    extensionConfig: VeoVideoExtensionConfig,
    baseConfig?: VeoVideoConfig,
    options?: { onProgress?: (progress: number) => void; returnOperationOnly?: boolean }
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    if (!videoUri || videoUri.trim().length === 0) {
      throw new Error("Video URI is required");
    }

    // Validate extension config
    const maxExtensions = extensionConfig.maxExtensions || 20;
    const extensionCount = Math.floor(extensionConfig.extensionSeconds / 7);
    
    if (extensionCount > maxExtensions) {
      throw new Error(`Cannot extend more than ${maxExtensions} times (${extensionCount} requested)`);
    }

    if (extensionConfig.extensionSeconds > 140) {
      throw new Error("Maximum extension is 140 seconds (20 extensions × 7 seconds)");
    }

    // Merge configs - extension requires specific settings
    const finalConfig = mergeVeoConfig(
      DEFAULT_VIDEO_EXTENSION_CONFIG,
      {
        ...baseConfig,
        durationSeconds: "8", // Must be 8 for extension
        resolution: "720p", // Extension only supports 720p
      }
    );
    validateVeoConfig(finalConfig);

    const { onProgress, returnOperationOnly } = options || {};

    // Start video extension
    // Note: The video parameter should be a Video object from a previous generation
    // For now, we'll use the URI directly - the API may need the full video object
    const operation = await this.client.generateVideos({
      prompt: prompt || "Continue the video seamlessly",
      video: {
        uri: videoUri,
      },
      config: {
        aspectRatio: finalConfig.aspectRatio,
        resolution: finalConfig.resolution,
        durationSeconds: finalConfig.durationSeconds,
        numberOfVideos: finalConfig.numberOfVideos || 1,
        negativePrompt: finalConfig.negativePrompt,
        personGeneration: finalConfig.personGeneration,
      },
    });

    if (!operation.name) {
      throw new Error("Failed to start video extension: no operation name returned");
    }

    // If only returning operation, return early
    if (returnOperationOnly) {
      return {
        operationName: operation.name,
        videoBlob: new Blob(),
      };
    }

    // Poll until complete
    if (onProgress) onProgress(5);
    const completedOperation = await pollOperation(operation, { onProgress });

    // Download video
    const videoBlob = await downloadVideoFromOperation(completedOperation, onProgress);

    // Extract video URI if available
    const resultVideoUri = completedOperation.response?.generatedVideos?.[0]?.video?.uri;

    return {
      videoBlob,
      operationName: operation.name,
      videoUri: resultVideoUri,
    };
  }

  /**
   * Extend video multiple times (chain extensions)
   */
  async extendVideoMultiple(
    videoUri: string,
    prompts: string[],
    extensionConfig: VeoVideoExtensionConfig,
    baseConfig?: VeoVideoConfig,
    options?: { onProgress?: (progress: number) => void }
  ): Promise<{ videoBlob: Blob; finalVideoUri?: string }> {
    let currentVideoUri = videoUri;
    const { onProgress } = options || {};
    const totalExtensions = prompts.length;

    for (let i = 0; i < totalExtensions; i++) {
      const prompt = prompts[i] || "Continue the video seamlessly";
      const extensionProgress = onProgress 
        ? (progress: number) => {
            // Scale progress across all extensions
            const baseProgress = (i / totalExtensions) * 100;
            const extensionProgress = (progress / totalExtensions);
            onProgress(baseProgress + extensionProgress);
          }
        : undefined;

      const result = await this.extendVideo(
        currentVideoUri,
        prompt,
        extensionConfig,
        baseConfig,
        { onProgress: extensionProgress }
      );

      currentVideoUri = result.videoUri || currentVideoUri;
    }

    // Download final video
    const client = getVeoClient();
    const finalBlob = await client.downloadVideo(currentVideoUri);

    return {
      videoBlob: finalBlob,
      finalVideoUri: currentVideoUri,
    };
  }

  protected async startGeneration(
    config: VeoVideoConfig,
    onProgress?: (progress: number) => void
  ): Promise<{ name: string; done?: boolean }> {
    throw new Error("Use extendVideo instead");
  }
}

/**
 * Factory function for video extension
 */
export async function extendVeoVideo(
  videoUri: string,
  prompt: string,
  extensionConfig: VeoVideoExtensionConfig,
  baseConfig?: VeoVideoConfig,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const generator = new VideoExtensionGenerator();
  const result = await generator.extendVideo(videoUri, prompt, extensionConfig, baseConfig, { onProgress });
  return result.videoBlob;
}
