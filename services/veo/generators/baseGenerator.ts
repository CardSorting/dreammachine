/**
 * Base generator for Veo video generation
 * Abstract base class following Factory pattern
 */

import { createVideoCoordinationService } from '../../video-coordination';
import { pollOperation, downloadVideoFromOperation } from '../core/veoOperationManager';
import type { VeoVideoConfig, VeoGenerationResult, VeoGenerationOptions } from '../types';

/**
 * Abstract base generator
 */
export abstract class BaseVeoGenerator {
  protected coordination = createVideoCoordinationService();
  protected client = this.coordination.getVeoClient();

  /**
   * Generate video - template method pattern
   */
  async generate(
    config: VeoVideoConfig,
    options: VeoGenerationOptions = {}
  ): Promise<VeoGenerationResult> {
    const { onProgress, returnOperationOnly } = options;

    // Start generation
    const operation = await this.startGeneration(config, onProgress);

    if (!operation.name) {
      throw new Error("Failed to start video generation: no operation name returned");
    }

    // If only returning operation, return early
    if (returnOperationOnly) {
      return {
        operationName: operation.name,
        videoBlob: new Blob(), // Empty blob as placeholder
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
   * Start the generation operation
   * 
   * Subclasses must implement this method to initiate video generation using the Veo API.
   * The implementation should:
   * 1. Call `this.client.generateVideos()` with the appropriate parameters
   * 2. Return the operation object with at least a `name` property
   * 3. Optionally call `onProgress` callback to report initial progress (0-5%)
   * 
   * @param config - Video generation configuration
   * @param onProgress - Optional progress callback (0-100)
   * @returns Promise resolving to an operation object with at least a `name` property
   * 
   * @example
   * ```typescript
   * protected async startGeneration(
   *   config: VeoVideoConfig,
   *   onProgress?: (progress: number) => void
   * ): Promise<{ name: string; done?: boolean }> {
   *   if (onProgress) onProgress(1);
   *   const operation = await this.client.generateVideos({
   *     prompt: this.prompt,
   *     config: { ...config }
   *   });
   *   return operation;
   * }
   * ```
   */
  protected abstract startGeneration(
    config: VeoVideoConfig,
    onProgress?: (progress: number) => void
  ): Promise<{ name: string; done?: boolean }>;
}
