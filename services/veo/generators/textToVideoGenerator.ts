/**
 * Text-to-video generator
 * Generates videos from text prompts using Veo 3.1
 */

import { BaseVeoGenerator } from './baseGenerator';
import { DEFAULT_TEXT_TO_VIDEO_CONFIG, mergeVeoConfig, validateVeoConfig } from '../core/veoConfig';
import type { VeoVideoConfig, VeoGenerationOptions } from '../types';

export class TextToVideoGenerator extends BaseVeoGenerator {
  private currentPrompt: string = '';

  /**
   * Generate video from text prompt
   */
  async generateWithPrompt(
    prompt: string,
    config?: VeoVideoConfig,
    options?: VeoGenerationOptions
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    if (!prompt || prompt.trim().length === 0) {
      throw new Error("Prompt is required");
    }

    this.currentPrompt = prompt;
    const finalConfig = mergeVeoConfig(DEFAULT_TEXT_TO_VIDEO_CONFIG, config);
    validateVeoConfig(finalConfig);

    return this.generate(finalConfig, options);
  }

  protected async startGeneration(
    config: VeoVideoConfig,
    onProgress?: (progress: number) => void
  ): Promise<{ name: string; done?: boolean }> {
    if (!this.currentPrompt) {
      throw new Error("Prompt must be set before calling startGeneration. Use generateWithPrompt instead.");
    }

    // Start video generation
    const operation = await this.client.generateVideos({
      prompt: this.currentPrompt,
      config: {
        aspectRatio: config.aspectRatio,
        resolution: config.resolution,
        durationSeconds: config.durationSeconds ? parseInt(config.durationSeconds, 10) : undefined,
        negativePrompt: config.negativePrompt,
        personGeneration: config.personGeneration,
      },
    });

    return operation;
  }
}

/**
 * Factory function for text-to-video generation
 */
export async function generateVideoFromPrompt(
  prompt: string,
  config?: VeoVideoConfig,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const generator = new TextToVideoGenerator();
  const result = await generator.generateWithPrompt(prompt, config, { onProgress });
  return result.videoBlob;
}
