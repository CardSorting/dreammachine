/**
 * Reference image generator
 * Generates videos with character consistency using up to 3 reference images
 */

import { BaseVeoGenerator } from './baseGenerator';
import { DEFAULT_TEXT_TO_VIDEO_CONFIG, mergeVeoConfig, validateVeoConfig } from '../core/veoConfig';
import { pollOperation, downloadVideoFromOperation } from '../core/veoOperationManager';
import type { VeoVideoConfig, VeoReferenceImage } from '../types';

export class ReferenceImageGenerator extends BaseVeoGenerator {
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
    options?: { onProgress?: (progress: number) => void; returnOperationOnly?: boolean }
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

    const { onProgress, returnOperationOnly } = options || {};

    // Convert reference images to API format
    const apiReferenceImages = referenceImages.map(ref => {
      const imageBytes = Uint8Array.from(atob(ref.imageData), c => c.charCodeAt(0));
      return {
        image: {
          imageBytes: imageBytes,
          mimeType: "image/png"
        },
        referenceType: ref.referenceType
      };
    });

    // Start video generation with reference images
    const operation = await this.client.generateVideos({
      prompt,
      config: {
        aspectRatio: finalConfig.aspectRatio,
        resolution: finalConfig.resolution,
        durationSeconds: finalConfig.durationSeconds,
        negativePrompt: finalConfig.negativePrompt,
        personGeneration: finalConfig.personGeneration,
      },
      referenceImages: apiReferenceImages,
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

  /**
   * Generate video from image with reference images (image-to-video with references)
   */
  async generateFromImageWithReferences(
    prompt: string,
    imageData: string,
    referenceImages: VeoReferenceImage[],
    config?: VeoVideoConfig,
    options?: { onProgress?: (progress: number) => void; returnOperationOnly?: boolean }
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

    const { onProgress, returnOperationOnly } = options || {};

    // Convert base64 to image bytes
    const imageBytes = Uint8Array.from(atob(imageData), c => c.charCodeAt(0));

    // Convert reference images
    const apiReferenceImages = referenceImages.map(ref => {
      const refImageBytes = Uint8Array.from(atob(ref.imageData), c => c.charCodeAt(0));
      return {
        image: {
          imageBytes: refImageBytes,
          mimeType: "image/png"
        },
        referenceType: ref.referenceType
      };
    });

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
      referenceImages: apiReferenceImages,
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
    throw new Error("Use generateWithReferences or generateFromImageWithReferences instead");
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
