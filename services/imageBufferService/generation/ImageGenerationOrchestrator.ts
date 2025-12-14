/**
 * Image Generation Orchestrator (Client-Side)
 * Handles image generation, caching, and story updates for client components
 * Uses UnifiedImageGenerationOrchestrator for actual generation
 * 
 * Note: This is the CLIENT-SIDE orchestrator for use in React components.
 * For server-side queue processing, see lib/queues/processors/image/imageGenerationOrchestrator.ts
 * 
 * @module services/imageBufferService/generation/ImageGenerationOrchestrator
 */

import type { Story } from '../../../types';
import type { ImageFormat, ImageSourceResult } from '../types';
import type { IUnifiedImageCache } from '../interfaces/IUnifiedImageCache';
import type { IClientImageService } from '../interfaces/IClientImageService';
import { UnifiedImageGenerationOrchestrator } from '../../image-generation/core/UnifiedImageGenerationOrchestrator';
import { NoOpProgressReporter } from '../../shared/progress/NoOpProgressReporter';
import { createLogger } from '../../shared/logging';

const logger = createLogger('ClientImageGeneration');

/**
 * Client-side image generation orchestrator
 * Facade over UnifiedImageGenerationOrchestrator for client-side use with caching
 * Provides simplified API for React components
 */
export class ImageGenerationOrchestrator {
  private readonly unifiedOrchestrator: UnifiedImageGenerationOrchestrator;

  constructor(
    private readonly generationService: IClientImageService,
    private readonly cache: IUnifiedImageCache,
    private readonly styleModifier: string
  ) {
    // Create unified orchestrator with client service, cache, and no-op progress
    this.unifiedOrchestrator = new UnifiedImageGenerationOrchestrator(
      undefined, // No server service (client-side only)
      generationService,
      cache,
      new NoOpProgressReporter(), // Client-side doesn't need progress reporting here
      styleModifier
    );
  }

  /**
   * Generate image and cache it
   * Updates story object and all cache layers
   * Delegates to UnifiedImageGenerationOrchestrator
   * 
   * @param page - Story page
   * @param index - Page index
   * @param storyId - Story ID
   * @param format - Image format
   * @param abortSignal - Optional abort signal
   * @returns Generated image source result or null if generation fails
   */
  async generateAndCache(
    page: Story['pages'][0],
    index: number,
    storyId: string,
    format: ImageFormat,
    abortSignal?: AbortSignal
  ): Promise<ImageSourceResult | null> {
    logger.debug('Generating and caching image', { storyId, pageIndex: index, format });
    
    const result = await this.unifiedOrchestrator.generateAndCache(
      page,
      index,
      storyId,
      format,
      abortSignal
    );

    if (result) {
      logger.info('Image generated and cached', { 
        storyId, 
        pageIndex: index, 
        format,
        wasGenerated: result.wasGenerated,
      });
    } else {
      logger.warn('Image generation returned null', { storyId, pageIndex: index, format });
    }

    return result;
  }
}
