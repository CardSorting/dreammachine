/**
 * Image-to-video generator
 * Generates videos from images using Veo 3.1
 */

import { BaseVeoGenerator } from './baseGenerator';
import { DEFAULT_IMAGE_TO_VIDEO_CONFIG, mergeVeoConfig, validateVeoConfig } from '../core/veoConfig';
import type { VeoVideoConfig, VeoGenerationOptions } from '../types';

export class ImageToVideoGenerator extends BaseVeoGenerator {
  private currentPrompt: string = '';
  private currentImageData: string = '';

  /**
   * Generate video from image
   */
  async generateFromImage(
    prompt: string,
    imageData: string,
    config?: VeoVideoConfig,
    options?: VeoGenerationOptions
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    if (!prompt || prompt.trim().length === 0) {
      throw new Error("Prompt is required");
    }

    if (!imageData || imageData.trim().length === 0) {
      throw new Error("Image data is required");
    }

    // Store data for startGeneration
    this.currentPrompt = prompt;
    this.currentImageData = imageData;

    const finalConfig = mergeVeoConfig(DEFAULT_IMAGE_TO_VIDEO_CONFIG, config);
    validateVeoConfig(finalConfig);

    // Use base class generate method (template method pattern)
    return this.generate(finalConfig, options);
  }

  protected async startGeneration(
    config: VeoVideoConfig,
    onProgress?: (progress: number) => void
  ): Promise<{ name: string; done?: boolean }> {
    if (!this.currentPrompt) {
      throw new Error("Prompt must be set before calling startGeneration. Use generateFromImage instead.");
    }

    if (!this.currentImageData) {
      throw new Error("Image data must be set before calling startGeneration. Use generateFromImage instead.");
    }

    if (onProgress) onProgress(1);

    // Convert base64 to image bytes
    const imageBytes = Uint8Array.from(atob(this.currentImageData), c => c.charCodeAt(0));

    // Start video generation
    const operation = await this.client.generateVideos({
      prompt: this.currentPrompt,
      image: {
        imageBytes: imageBytes,
        mimeType: "image/png"
      },
      config: {
        aspectRatio: config.aspectRatio,
        resolution: config.resolution,
        durationSeconds: config.durationSeconds,
        negativePrompt: config.negativePrompt,
        personGeneration: config.personGeneration,
      },
    });

    return operation;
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
