/**
 * Base generator for Veo video generation
 * Abstract base class following Factory pattern
 */

import { getVeoClient } from '../core/veoClient';
import { pollOperation, waitForVideoUri, downloadVideoFromOperation } from '../core/veoOperationManager';
import type { VeoVideoConfig, VeoGenerationResult, VeoGenerationOptions } from '../types';

/**
 * Abstract base generator
 */
export abstract class BaseVeoGenerator {
  protected client = getVeoClient();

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
   * Start the generation operation (to be implemented by subclasses)
   */
  protected abstract startGeneration(
    config: VeoVideoConfig,
    onProgress?: (progress: number) => void
  ): Promise<{ name: string; done?: boolean }>;
}
