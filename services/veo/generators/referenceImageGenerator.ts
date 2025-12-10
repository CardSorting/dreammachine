/**
 * Reference image generator
 * Generates videos with character consistency using up to 3 reference images
 */

import { BaseVeoGenerator } from './baseGenerator';
import { DEFAULT_TEXT_TO_VIDEO_CONFIG, mergeVeoConfig, validateVeoConfig } from '../core/veoConfig';
import type { VeoVideoConfig, VeoReferenceImage, VeoGenerationOptions } from '../types';

export class ReferenceImageGenerator extends BaseVeoGenerator {
  private currentPrompt: string = '';
  private currentReferenceImages: VeoReferenceImage[] = [];
  private currentImageData: string | null = null; // Optional source image for image-to-video with references
  /**
   * Generate video with reference images for character consistency
   * @param prompt - Text description for the video
   * @param referenceImages - Up to 3 reference images
   * @param config - Video configuration
   */
  async generateWithReferences(
    prompt: string,
    referenceImages: VeoReferenceImage[],
    config?: VeoVideoConfig,
    options?: VeoGenerationOptions
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    if (!prompt || prompt.trim().length === 0) {
      throw new Error("Prompt is required");
    }

    if (!referenceImages || referenceImages.length === 0) {
      throw new Error("At least one reference image is required");
    }

    if (referenceImages.length > 3) {
      throw new Error("Maximum 3 reference images allowed");
    }

    // Store data for startGeneration
    this.currentPrompt = prompt;
    this.currentReferenceImages = referenceImages;
    this.currentImageData = null; // No source image for this method

    // Merge config - reference images require specific settings
    const finalConfig = mergeVeoConfig(
      DEFAULT_TEXT_TO_VIDEO_CONFIG,
      {
        ...config,
        durationSeconds: "8", // Must be 8 when using reference images
        aspectRatio: "16:9", // Reference images only support 16:9
        personGeneration: "allow_adult", // Required for reference images
      }
    );
    validateVeoConfig(finalConfig);

    // Use base class generate method (template method pattern)
    return this.generate(finalConfig, options);
  }

  /**
   * Generate video from image with reference images (image-to-video with references)
   */
  async generateFromImageWithReferences(
    prompt: string,
    imageData: string,
    referenceImages: VeoReferenceImage[],
    config?: VeoVideoConfig,
    options?: VeoGenerationOptions
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    if (!prompt || prompt.trim().length === 0) {
      throw new Error("Prompt is required");
    }

    if (!imageData || imageData.trim().length === 0) {
      throw new Error("Image data is required");
    }

    if (!referenceImages || referenceImages.length === 0) {
      throw new Error("At least one reference image is required");
    }

    if (referenceImages.length > 3) {
      throw new Error("Maximum 3 reference images allowed");
    }

    // Store data for startGeneration
    this.currentPrompt = prompt;
    this.currentReferenceImages = referenceImages;
    this.currentImageData = imageData; // Source image for image-to-video

    // Merge config
    const finalConfig = mergeVeoConfig(
      DEFAULT_TEXT_TO_VIDEO_CONFIG,
      {
        ...config,
        durationSeconds: "8",
        personGeneration: "allow_adult",
      }
    );
    validateVeoConfig(finalConfig);

    // Use base class generate method (template method pattern)
    return this.generate(finalConfig, options);
  }

  protected async startGeneration(
    config: VeoVideoConfig,
    onProgress?: (progress: number) => void
  ): Promise<{ name: string; done?: boolean }> {
    if (!this.currentPrompt) {
      throw new Error("Prompt must be set before calling startGeneration. Use generateWithReferences or generateFromImageWithReferences instead.");
    }

    if (!this.currentReferenceImages || this.currentReferenceImages.length === 0) {
      throw new Error("Reference images must be set before calling startGeneration. Use generateWithReferences or generateFromImageWithReferences instead.");
    }

    if (onProgress) onProgress(1);

    // Convert reference images to API format
    // Note: imageBytes should be a base64 string, not Uint8Array
    const apiReferenceImages = this.currentReferenceImages.map(ref => {
      return {
        image: {
          imageBytes: ref.imageData,
          mimeType: "image/png"
        },
        referenceType: ref.referenceType
      };
    });

    // Build the request parameters
    const requestParams: any = {
      prompt: this.currentPrompt,
      config: {
        aspectRatio: config.aspectRatio,
        resolution: config.resolution,
        durationSeconds: config.durationSeconds ? parseInt(config.durationSeconds, 10) : undefined,
        negativePrompt: config.negativePrompt,
        personGeneration: config.personGeneration,
      },
      referenceImages: apiReferenceImages,
    };

    // Add source image if provided (for image-to-video with references)
    // Note: imageBytes should be a base64 string, not Uint8Array
    if (this.currentImageData) {
      requestParams.image = {
        imageBytes: this.currentImageData,
        mimeType: "image/png"
      };
    }

    // Start video generation
    const operation = await this.client.generateVideos(requestParams);

    return operation;
  }
}

/**
 * Factory function for reference image generation
 */
export async function generateVideoWithReferences(
  prompt: string,
  referenceImages: VeoReferenceImage[],
  config?: VeoVideoConfig,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const generator = new ReferenceImageGenerator();
  const result = await generator.generateWithReferences(prompt, referenceImages, config, { onProgress });
  return result.videoBlob;
}
