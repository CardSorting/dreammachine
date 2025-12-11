/**
 * Resolves image data from various sources (page data, cache, or generation)
 * Implements strategy pattern for image source resolution
 * Refactored with world-class architecture and clear separation of concerns
 * 
 * @module services/imageBufferService/ImageSourceResolver
 */

import { Story } from '../../types';
import { ImageSourceResult, ImageFormat, ImageBufferConfig } from './types';
import { getStylePromptModifier } from '../../data/styles/registry';
import type { IUnifiedImageCache } from './interfaces/IUnifiedImageCache';
import type { IClientImageService } from './interfaces/IClientImageService';
import { FormatResolver } from './resolution/FormatResolver';
import { ImageResolutionPipeline } from './resolution/ImageResolutionPipeline';
import {
  PageDataResolutionStrategy,
  CacheResolutionStrategy,
  GenerationResolutionStrategy,
} from './resolution/strategies';
import { ImageGenerationOrchestrator } from './generation/ImageGenerationOrchestrator';
import { ImagePrefetchService } from './prefetch/ImagePrefetchService';
import { getClientCache } from './cache/ClientCacheFactory';
import { getClientImageService } from './factories/ClientImageServiceFactory';
import { urlToBase64 } from './core/ImageGenerationUtils';

/**
 * Resolves image data from various sources
 * Handles portrait/square format selection, cache lookup, and on-demand generation
 * Uses dependency injection for all services
 */
export class ImageSourceResolver {
  private readonly formatResolver: FormatResolver;
  private readonly cache: IUnifiedImageCache;
  private readonly generationService: IClientImageService;
  private readonly generationOrchestrator: ImageGenerationOrchestrator;
  private readonly prefetchService: ImagePrefetchService;
  private readonly resolutionPipeline: ImageResolutionPipeline;
  private readonly preferredFormat: ImageFormat;

  constructor(
    private readonly story: Story,
    private readonly config: ImageBufferConfig,
    cache?: IUnifiedImageCache,
    generationService?: IClientImageService
  ) {
    this.preferredFormat = this.config.usePortrait ? 'portrait' : 'square';
    const styleModifier = getStylePromptModifier(story.styleId);

    // Use dependency injection or create from factories
    // Default to client cache to avoid bundling server-only dependencies
    // Server-side code should inject ServerImageCache via dependency injection if needed
    this.cache = cache ?? getClientCache();
    this.generationService = generationService ?? getClientImageService();
    
    // Initialize services
    this.formatResolver = new FormatResolver();
    this.generationOrchestrator = new ImageGenerationOrchestrator(
      this.generationService,
      this.cache,
      styleModifier
    );
    this.prefetchService = new ImagePrefetchService(
      this.generationService,
      this.cache,
      styleModifier
    );

    // Initialize resolution strategies
    const pageDataStrategy = new PageDataResolutionStrategy(this.formatResolver);
    const cacheStrategy = new CacheResolutionStrategy(this.cache, this.formatResolver);
    const generationStrategy = new GenerationResolutionStrategy(
      this.generationService,
      this.cache,
      styleModifier
    );

    // Initialize pipeline
    this.resolutionPipeline = new ImageResolutionPipeline(
      this.story,
      this.preferredFormat,
      pageDataStrategy,
      cacheStrategy,
      generationStrategy
    );
  }

  /**
   * Resolves image data for a specific page index
   * Tries sources in order: page data -> cache -> queue-based generation (fallback only)
   * 
   * For video generation, images should already be present in page data (pre-generated server-side).
   * Generation is only used as a fallback for edge cases.
   * 
   * Automatically falls back from portrait to square when portrait is preferred but unavailable
   * 
   * @param index - Page index
   * @param abortSignal - Optional abort signal to cancel generation
   * @returns Resolved image source result
   */
  async resolve(
    index: number,
    abortSignal?: AbortSignal
  ): Promise<ImageSourceResult | null> {
    // Use pipeline to resolve image
    const result = await this.resolutionPipeline.resolve(index, abortSignal);

    if (!result) {
      return null;
    }

    // If image was generated, trigger prefetch of alternate format in background
    if (result.wasGenerated && this.story.id) {
      const page = this.story.pages[index];
      this.prefetchService.prefetchAlternateFormat(
        page,
        index,
        this.story.id,
        result.format,
        abortSignal
      ).catch(() => {
        // Silently fail - prefetch is optional
      });
    }

    return result;
  }

  /**
   * Converts a cached URL to base64 if needed for story persistence
   * This is called when saving the story to ensure base64 format for storage
   * 
   * @param imageData - Image data (URL or base64)
   * @returns Base64 encoded image data
   */
  async convertUrlToBase64IfNeeded(imageData: string): Promise<string> {
    // If already base64, return as-is
    if (!imageData.startsWith('http://') && !imageData.startsWith('https://')) {
      return imageData;
    }
    
    // Use utility function for URL to base64 conversion
    return await urlToBase64(imageData);
  }
}
