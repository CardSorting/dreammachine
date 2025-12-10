/**
 * Video extension generator
 * Extends Veo videos beyond 8 seconds (up to 20 extensions, 7 seconds each)
 */

import { BaseVeoGenerator } from './baseGenerator';
import { DEFAULT_VIDEO_EXTENSION_CONFIG, mergeVeoConfig, validateVeoConfig } from '../core/veoConfig';
import { getVeoClient } from '../core/veoClient';
import type { VeoVideoConfig, VeoVideoExtensionConfig, VeoGenerationOptions } from '../types';

export class VideoExtensionGenerator extends BaseVeoGenerator {
  private currentVideoUri: string = '';
  private currentPrompt: string = '';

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
    options?: VeoGenerationOptions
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

    // Store data for startGeneration
    this.currentVideoUri = videoUri;
    this.currentPrompt = prompt || "Continue the video seamlessly";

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

    // Use base class generate method (template method pattern)
    return this.generate(finalConfig, options);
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
    if (!this.currentVideoUri) {
      throw new Error("Video URI must be set before calling startGeneration. Use extendVideo instead.");
    }

    if (onProgress) onProgress(1);

    // Start video extension
    // Note: The video parameter should be a Video object from a previous generation
    // For now, we'll use the URI directly - the API may need the full video object
    const operation = await this.client.generateVideos({
      prompt: this.currentPrompt,
      video: {
        uri: this.currentVideoUri,
      },
      config: {
        aspectRatio: config.aspectRatio,
        resolution: config.resolution,
        durationSeconds: config.durationSeconds ? parseInt(config.durationSeconds, 10) : undefined,
        numberOfVideos: config.numberOfVideos || 1,
        negativePrompt: config.negativePrompt,
        personGeneration: config.personGeneration,
      },
    });

    return operation;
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
