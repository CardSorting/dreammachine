/**
 * Image-to-video generator
 * Generates videos from images using Veo 3.1
 */

import { BaseVeoGenerator } from './baseGenerator';
import { DEFAULT_IMAGE_TO_VIDEO_CONFIG, mergeVeoConfig, validateVeoConfig } from '../core/veoConfig';
import { pollOperation, downloadVideoFromOperation } from '../core/veoOperationManager';
import type { VeoVideoConfig } from '../types';

export class ImageToVideoGenerator extends BaseVeoGenerator {
  /**
   * Generate video from image
   */
  async generateFromImage(
    prompt: string,
    imageData: string,
    config?: VeoVideoConfig,
    options?: { onProgress?: (progress: number) => void; returnOperationOnly?: boolean }
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    if (!prompt || prompt.trim().length === 0) {
      throw new Error("Prompt is required");
    }

    if (!imageData || imageData.trim().length === 0) {
      throw new Error("Image data is required");
    }

    const finalConfig = mergeVeoConfig(DEFAULT_IMAGE_TO_VIDEO_CONFIG, config);
    validateVeoConfig(finalConfig);

    const { onProgress, returnOperationOnly } = options || {};

    // Convert base64 to image bytes
    const imageBytes = Uint8Array.from(atob(imageData), c => c.charCodeAt(0));

    // Start video generation
    const operation = await this.client.generateVideos({
      prompt,
      image: {
        imageBytes: imageBytes,
        mimeType: "image/png"
      },
      config: {
        aspectRatio: finalConfig.aspectRatio,
        resolution: finalConfig.resolution,
        durationSeconds: finalConfig.durationSeconds,
        negativePrompt: finalConfig.negativePrompt,
        personGeneration: finalConfig.personGeneration,
      },
    });

    if (!operation.name) {
      throw new Error("Failed to start video generation: no operation name returned");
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
    const videoUri = completedOperation.response?.generatedVideos?.[0]?.video?.uri;

    return {
      videoBlob,
      operationName: operation.name,
      videoUri,
    };
  }

  protected async startGeneration(
    config: VeoVideoConfig,
    onProgress?: (progress: number) => void
  ): Promise<{ name: string; done?: boolean }> {
    throw new Error("Use generateFromImage instead");
  }
}

/**
 * Factory function for image-to-video generation
 */
export async function generateVideoFromImage(
  prompt: string,
  imageData: string,
  config?: VeoVideoConfig,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const generator = new ImageToVideoGenerator();
  const result = await generator.generateFromImage(prompt, imageData, config, { onProgress });
  return result.videoBlob;
}
