/**
 * Video Generation Orchestrator
 * Centralized service for managing all video generation requests with deduplication,
 * collision prevention, caching, and batch processing
 */

import { pollOperation, downloadVideoFromOperation } from '../core/veoOperationManager';
import { createVideoCoordinationService } from '../../video-coordination';
import { getRequestDeduplicator } from './requestDeduplicator';
import { getGenerationStateManager } from '../services/generationStateManager';
import { validateGenerationRequestOrThrow } from '../utils/validationService';
import { handleGenerationError, logGenerationError } from '../utils/errorHandler';
import { generateCacheKey, generateOperationKey } from '@/lib/veo/utils/generationKeyUtils';
import { uploadVideoIfNeeded } from '@/lib/veo/actions/uploadHelpers';
import { uploadExtendedVideoIfNeeded } from '@/lib/veo/actions/uploadHelpers';
import {
  DEFAULT_TEXT_TO_VIDEO_CONFIG,
  DEFAULT_IMAGE_TO_VIDEO_CONFIG,
  DEFAULT_VIDEO_EXTENSION_CONFIG,
  mergeVeoConfig,
  validateVeoConfig,
} from '../core/veoConfig';
import type {
  GenerationRequest,
  GenerationResult,
  BatchGenerationResult,
  BatchGenerationOptions,
  OperationTracking,
} from './types';
import type { VeoVideoConfig, VeoReferenceImage } from '../types';
import { TextToVideoGenerator } from '../generators/textToVideoGenerator';
import { ImageToVideoGenerator } from '../generators/imageToVideoGenerator';
import { ReferenceImageGenerator } from '../generators/referenceImageGenerator';
import { VideoExtensionGenerator } from '../generators/videoExtensionGenerator';
import { shouldUseInterpolation } from '@/lib/veo/utils/transitionGenerationUtils';
import { deduplicateRequests, mapResultsToRequests } from '@/lib/veo/utils/batchGenerationUtils';

/**
 * Video Generation Orchestrator
 * Service managing all video generation with dependency injection
 */
export class VideoGenerationOrchestrator {
  private client: any;
  private cache: any;
  private deduplicator = getRequestDeduplicator();
  private stateManager = getGenerationStateManager();
  private operations = new Map<string, OperationTracking>();

  constructor(coordinationService?: any) {
    const coordination = coordinationService || createVideoCoordinationService();
    this.client = coordination.getVeoClient();
    this.cache = coordination.getVideoCache();
  }

  /**
   * Generate a single video
   */
  async generateVideo(
    request: GenerationRequest,
    userId: string
  ): Promise<GenerationResult> {
    // Validate request using centralized validation service
    validateGenerationRequestOrThrow(request);

    // Check cache first
    const cacheKey = generateCacheKey(request);
    const cached = this.cache.get(cacheKey);
    if (cached && cached.videoUrl) {
      return {
        success: true,
        videoUrl: cached.videoUrl,
        videoUri: cached.videoUri,
        cacheHit: true,
      };
    }

    // Check for in-flight request
    const inFlight = this.deduplicator.getInFlightRequest(request);
    if (inFlight) {
      return inFlight;
    }

    // Create new generation promise with deduplication
    const promise = this.deduplicator.getOrCreateRequest(
      request,
      () => this.executeGeneration(request, userId, cacheKey)
    );

    return promise;
  }

  /**
   * Generate videos in batch
   */
  async generateBatch(
    requests: GenerationRequest[],
    userId: string,
    options: BatchGenerationOptions = {}
  ): Promise<BatchGenerationResult> {
    const {
      concurrency = 5,
      continueOnError = true,
      onProgress,
      onItemProgress,
    } = options;

    // Deduplicate requests
    const { uniqueRequests, mapping } = deduplicateRequests(requests);

    // Process unique requests with concurrency limit
    const uniqueResults = await this.processWithConcurrency(
      uniqueRequests,
      userId,
      concurrency,
      continueOnError,
      onItemProgress
    );

    // Map results back to original request indices
    const results = mapResultsToRequests(uniqueResults, mapping);

    // Report progress
    if (onProgress) {
      onProgress(results.length, requests.length);
    }

    // Calculate statistics
    const successful = results.filter(r => r.success && r.videoUrl).length;
    const failed = results.filter(r => !r.success).length;
    const cached = results.filter(r => r.cacheHit).length;

    return {
      results,
      total: results.length,
      successful,
      failed,
      cached,
    };
  }

  /**
   * Get in-flight request if exists
   */
  getInFlightRequest(request: GenerationRequest): Promise<GenerationResult> | null {
    return this.deduplicator.getInFlightRequest(request);
  }

  /**
   * Execute generation (internal)
   */
  private async executeGeneration(
    request: GenerationRequest,
    userId: string,
    cacheKey: string
  ): Promise<GenerationResult> {
    const operationKey = generateOperationKey(request.storyId, request.pageNumber);
    const tracking: OperationTracking = {
      operationName: '',
      status: 'in-progress',
      request,
      startedAt: Date.now(),
    };
    this.operations.set(operationKey, tracking);

    // Register in state manager
    this.stateManager.registerOperation(operationKey, request, '', false);

    try {
      // Execute based on type
      let result: { videoBlob: Blob; operationName?: string; videoUri?: string };

      switch (request.type) {
        case 'text-to-video':
          result = await this.generateTextToVideo(request);
          break;

        case 'image-to-video':
          result = await this.generateImageToVideo(request);
          break;

        case 'reference-images':
          result = await this.generateWithReferences(request);
          break;

        case 'transition':
          result = await this.generateTransition(request);
          break;

        case 'extension':
          result = await this.generateExtension(request);
          break;

        case 'key-moment':
          result = await this.generateKeyMoment(request);
          break;

        default:
          throw new Error(`Unknown generation type: ${(request as any).type}`);
      }

      // Upload video if needed (handle extensions differently)
      let videoUrl: string | undefined;
      if (request.type === 'extension') {
        videoUrl = await uploadExtendedVideoIfNeeded(
          request.storyId,
          userId,
          request.pageNumber,
          result.videoBlob
        );
      } else {
        videoUrl = await uploadVideoIfNeeded(
          request.storyId,
          userId,
          request.pageNumber,
          result.videoBlob,
          request.returnOperationOnly
        );
      }

      // Cache result
      if (videoUrl && result.videoUri) {
        this.cache.set(cacheKey, {
          videoUrl,
          videoUri: result.videoUri,
        });
      }

      const generationResult: GenerationResult = {
        success: true,
        videoUrl,
        videoUri: result.videoUri,
        operationName: result.operationName,
      };

      // Update tracking
      tracking.status = 'completed';
      tracking.completedAt = Date.now();
      tracking.result = generationResult;

      // Update state manager
      this.stateManager.updateOperation(operationKey, {
        status: 'completed',
        result: generationResult,
        operationName: result.operationName,
      });

      return generationResult;
    } catch (error) {
      logGenerationError(error, { request, userId, operation: 'executeGeneration' });
      const errorResult = handleGenerationError(error, request);
      
      // Update tracking
      tracking.status = 'failed';
      tracking.completedAt = Date.now();
      tracking.error = errorResult.error;

      // Update state manager
      this.stateManager.updateOperation(operationKey, {
        status: 'failed',
        error: errorResult.error,
      });

      return errorResult;
    }
  }

  /**
   * Generate text-to-video
   */
  private async generateTextToVideo(
    request: GenerationRequest & { type: 'text-to-video' }
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    const config = mergeVeoConfig(DEFAULT_TEXT_TO_VIDEO_CONFIG, request.config);
    validateVeoConfig(config);

    const generator = new TextToVideoGenerator();
    return generator.generateWithPrompt(request.prompt, config, {
      returnOperationOnly: request.returnOperationOnly,
    });
  }

  /**
   * Generate image-to-video
   */
  private async generateImageToVideo(
    request: GenerationRequest & { type: 'image-to-video' }
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    const config = mergeVeoConfig(DEFAULT_IMAGE_TO_VIDEO_CONFIG, request.config);
    validateVeoConfig(config);

    const generator = new ImageToVideoGenerator();
    return generator.generateFromImage(
      request.prompt,
      request.imageData,
      config,
      {
        returnOperationOnly: request.returnOperationOnly,
      }
    );
  }

  /**
   * Generate with reference images
   */
  private async generateWithReferences(
    request: GenerationRequest & { type: 'reference-images' }
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    const config = mergeVeoConfig(DEFAULT_TEXT_TO_VIDEO_CONFIG, {
      ...request.config,
      durationSeconds: '8',
      aspectRatio: '16:9',
      personGeneration: 'allow_adult',
    });
    validateVeoConfig(config);

    const generator = new ReferenceImageGenerator();
    return generator.generateWithReferences(
      request.prompt,
      request.referenceImages,
      config,
      {
        returnOperationOnly: request.returnOperationOnly,
      }
    );
  }

  /**
   * Generate transition
   */
  private async generateTransition(
    request: GenerationRequest & { type: 'transition' }
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    const config = mergeVeoConfig(DEFAULT_IMAGE_TO_VIDEO_CONFIG, request.config);
    validateVeoConfig(config);

    const generator = new ImageToVideoGenerator();
    
    // Use interpolation if end image is provided
    if (shouldUseInterpolation(request.startImageData, request.endImageData)) {
      // For now, use simple image-to-video (full interpolation API not available)
      // In the future, this could use a dedicated interpolation generator
      return generator.generateFromImage(
        request.prompt,
        request.startImageData,
        config
      );
    } else {
      // Simple image-to-video transition
      return generator.generateFromImage(
        request.prompt,
        request.startImageData,
        config
      );
    }
  }

  /**
   * Generate extension
   */
  private async generateExtension(
    request: GenerationRequest & { type: 'extension' }
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    const config = mergeVeoConfig(DEFAULT_VIDEO_EXTENSION_CONFIG, {
      ...request.baseConfig,
      durationSeconds: '8',
      resolution: '720p',
    });
    validateVeoConfig(config);

    const generator = new VideoExtensionGenerator();
    return generator.extendVideo(
      request.videoUri,
      request.prompt,
      request.extensionConfig,
      config
    );
  }

  /**
   * Generate key moment
   */
  private async generateKeyMoment(
    request: GenerationRequest & { type: 'key-moment' }
  ): Promise<{ videoBlob: Blob; operationName?: string; videoUri?: string }> {
    const config = mergeVeoConfig(DEFAULT_TEXT_TO_VIDEO_CONFIG, {
      ...request.config,
      durationSeconds: '4', // Shorter for key moments
    });
    validateVeoConfig(config);

    if (request.imageData) {
      const generator = new ImageToVideoGenerator();
      return generator.generateFromImage(request.prompt, request.imageData, config);
    } else {
      const generator = new TextToVideoGenerator();
      return generator.generateWithPrompt(request.prompt, config);
    }
  }

  /**
   * Process requests with concurrency limit
   */
  private async processWithConcurrency(
    requests: GenerationRequest[],
    userId: string,
    concurrency: number,
    continueOnError: boolean,
    onItemProgress?: (index: number, result: GenerationResult) => void
  ): Promise<GenerationResult[]> {
    const results: GenerationResult[] = [];
    const executing: Promise<void>[] = [];

    for (let i = 0; i < requests.length; i++) {
      const request = requests[i];
      const promise = this.generateVideo(request, userId)
        .then(result => {
          results[i] = result;
          if (onItemProgress) {
            onItemProgress(i, result);
          }
        })
        .catch(error => {
          const errorResult: GenerationResult = {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
          };
          results[i] = errorResult;
          if (onItemProgress) {
            onItemProgress(i, errorResult);
          }
          if (!continueOnError) {
            throw error;
          }
        });

      executing.push(promise);

      // Wait for slot if at concurrency limit
      if (executing.length >= concurrency) {
        await Promise.race(executing);
        executing.splice(
          executing.findIndex(p => p === promise),
          1
        );
      }
    }

    // Wait for remaining
    await Promise.all(executing);

    return results;
  }

  /**
   * Get operation tracking (delegates to state manager)
   */
  getOperationTracking(storyId?: string, pageNumber?: number): OperationTracking | null {
    if (storyId !== undefined && pageNumber !== undefined) {
      const operationKey = generateOperationKey(storyId, pageNumber);
      return this.stateManager.getOperation(operationKey) || this.operations.get(operationKey) || null;
    }
    return null;
  }
}

/**
 * Get orchestrator instance using coordination service
 * Uses coordination service registry instead of singleton pattern
 */
export function getVideoGenerationOrchestrator(): VideoGenerationOrchestrator {
  const coordination = createVideoCoordinationService();
  return new VideoGenerationOrchestrator(coordination);
}

/**
 * Reset function kept for testing compatibility
 * Note: No longer needed with DI pattern, but kept for backward compatibility
 */
export function resetVideoGenerationOrchestrator(): void {
  // No-op: DI pattern doesn't use singletons
}
