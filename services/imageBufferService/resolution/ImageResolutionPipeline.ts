/**
 * Image Resolution Pipeline
 * Orchestrates resolution strategies in order
 * Tries page data -> cache -> generation
 * 
 * @module services/imageBufferService/resolution/ImageResolutionPipeline
 */

import type { Story } from '../../../types';
import type { ImageSourceResult, ImageFormat } from '../types';
import { FormatResolver } from './FormatResolver';
import {
  PageDataResolutionStrategy,
  CacheResolutionStrategy,
  GenerationResolutionStrategy,
} from './strategies';

/**
 * Image resolution pipeline
 * Orchestrates multiple resolution strategies in order
 */
export class ImageResolutionPipeline {
  private readonly pageDataStrategy: PageDataResolutionStrategy;
  private readonly cacheStrategy: CacheResolutionStrategy;
  private readonly generationStrategy: GenerationResolutionStrategy;

  constructor(
    private readonly story: Story,
    private readonly preferredFormat: ImageFormat,
    pageDataStrategy: PageDataResolutionStrategy,
    cacheStrategy: CacheResolutionStrategy,
    generationStrategy: GenerationResolutionStrategy
  ) {
    this.pageDataStrategy = pageDataStrategy;
    this.cacheStrategy = cacheStrategy;
    this.generationStrategy = generationStrategy;
  }

  /**
   * Resolve image for a specific page index
   * Tries strategies in order: page data -> cache -> generation
   * 
   * @param index - Page index
   * @param abortSignal - Optional abort signal
   * @returns Resolved image source or null if not found
   */
  async resolve(
    index: number,
    abortSignal?: AbortSignal
  ): Promise<ImageSourceResult | null> {
    // Validate index
    if (index < 0 || index >= this.story.pages.length) {
      return null;
    }

    const page = this.story.pages[index];

    // Strategy 1: Try page data
    const pageDataResult = this.pageDataStrategy.resolve(
      page,
      index,
      this.preferredFormat
    );
    if (pageDataResult) {
      return pageDataResult;
    }

    // Strategy 2: Try cache
    const cacheResult = await this.cacheStrategy.resolve(
      page,
      index,
      this.story.id,
      this.preferredFormat
    );
    if (cacheResult) {
      return cacheResult;
    }

    // Strategy 3: Generate on-demand
    const generationResult = await this.generationStrategy.resolve(
      page,
      index,
      this.story.id,
      this.preferredFormat,
      abortSignal
    );
    if (generationResult) {
      return generationResult;
    }

    return null;
  }
}
