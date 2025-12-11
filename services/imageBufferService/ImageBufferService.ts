/**
 * Main service for managing image buffering and caching
 * Orchestrates all image loading, caching, and prefetching operations
 * 
 * Follows separation of concerns with dedicated components:
 * - ImageCacheManager: Memory cache management
 * - ImageSourceResolver: Image data resolution
 * - ImageLoader: HTMLImageElement creation
 * - ImagePrefetcher: Prefetching strategy
 * 
 * @module services/imageBufferService/ImageBufferService
 */

import { Story } from '../../types';
import { ImageBufferConfig, DEFAULT_CONFIG } from './types';
import { ImageCacheManager } from './ImageCacheManager';
import { ImageSourceResolver } from './ImageSourceResolver';
import { ImageLoader } from './ImageLoader';
import { ImagePrefetcher } from './ImagePrefetcher';
import { getStylePromptModifier } from '../../data/styles/registry';

/**
 * Manages lazy loading and caching of images for the video renderer.
 * Ensures we don't hold 200+ high-res images in memory at once.
 * Supports both 1:1 (square) and 9:16 (portrait) image formats.
 * 
 * @example
 * ```ts
 * const service = new ImageBufferService(story, true);
 * const image = await service.getImage(0);
 * ```
 */
export class ImageBufferService {
  private readonly cacheManager: ImageCacheManager;
  private readonly sourceResolver: ImageSourceResolver;
  private readonly imageLoader: ImageLoader;
  private readonly prefetcher: ImagePrefetcher;
  private readonly config: ImageBufferConfig;

  /**
   * Creates a new ImageBufferService instance
   * 
   * @param story - Story object containing pages with image data
   * @param usePortrait - Whether to use portrait (9:16) images for video export
   * @param config - Optional configuration overrides
   */
  constructor(
    private readonly story: Story,
    usePortrait: boolean = true,
    config: Partial<ImageBufferConfig> = {}
  ) {
    // Merge provided config with defaults
    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
      usePortrait,
      isTestMode: this.detectTestMode(),
    };

    // Initialize components
    this.cacheManager = new ImageCacheManager(this.config);
    this.sourceResolver = new ImageSourceResolver(this.story, this.config);
    this.imageLoader = new ImageLoader(this.config);
    
    // Prefetcher needs a reference to loadImage method and story context for coordinator
    const styleModifier = getStylePromptModifier(story.styleId);
    
    this.prefetcher = new ImagePrefetcher(
      this.cacheManager,
      this.config,
      (index) => this.loadImage(index),
      story,
      styleModifier
    );
  }

  /**
   * Retrieves an image for a specific page index.
   * Automatically triggers prefetching for subsequent pages.
   * 
   * @param index - Page index (0-based)
   * @param abortSignal - Optional abort signal to cancel loading
   * @param disableGeneration - If true, prevents image generation (for video export initialization)
   * @returns Promise resolving to HTMLImageElement or null if not found/error
   */
  async getImage(
    index: number,
    abortSignal?: AbortSignal,
    disableGeneration: boolean = false
  ): Promise<HTMLImageElement | null> {
    // Check abort signal before starting
    if (abortSignal?.aborted) {
      return null;
    }

    // 1. Cleanup old images to free memory
    this.cacheManager.cleanup(index);

    // 2. Prefetch upcoming images (only if not aborted and generation is enabled)
    // Skip prefetching if generation is disabled to avoid unnecessary work
    if (!abortSignal?.aborted && !disableGeneration) {
      this.prefetcher.prefetch(index, this.story.pages.length);
    }

    // 3. Get current image
    return this.loadImage(index, abortSignal, disableGeneration);
  }

  /**
   * Loads an image for a specific index
   * Handles caching and pending request deduplication
   * 
   * @param index - Page index
   * @param abortSignal - Optional abort signal for cancellation
   * @param disableGeneration - If true, prevents image generation (for video export initialization)
   * @returns Promise resolving to HTMLImageElement or null
   */
  private async loadImage(
    index: number,
    abortSignal?: AbortSignal,
    disableGeneration: boolean = false
  ): Promise<HTMLImageElement | null> {
    // Check abort signal before starting
    if (abortSignal?.aborted) {
      return null;
    }

    // Check memory cache first
    if (this.cacheManager.has(index)) {
      return this.cacheManager.get(index)!;
    }

    // Check pending requests (deduplicate concurrent requests)
    if (this.cacheManager.isPending(index)) {
      return this.cacheManager.getPending(index)!;
    }

    // Start loading
    const promise = this.loadImageInternal(index, abortSignal, disableGeneration);
    this.cacheManager.setPending(index, promise);

    try {
      const result = await promise;
      if (result) {
        this.cacheManager.set(index, result);
      }
      return result;
    } finally {
      this.cacheManager.removePending(index);
    }
  }

  /**
   * Internal method to load an image from source
   * Resolves image data and loads it into HTMLImageElement
   * @param abortSignal - Optional abort signal for cancellation
   * @param disableGeneration - If true, prevents image generation (for video export initialization)
   */
  private async loadImageInternal(
    index: number,
    abortSignal?: AbortSignal,
    disableGeneration: boolean = false
  ): Promise<HTMLImageElement | null> {
    // Check abort signal before starting
    if (abortSignal?.aborted) {
      return null;
    }

    // Resolve image source (page data, cache, or generation if enabled)
    const sourceResult = await this.sourceResolver.resolve(index, abortSignal, disableGeneration);
    if (!sourceResult || !sourceResult.imageData) {
      return null;
    }

    // Check abort signal after resolution (generation might have taken time)
    if (abortSignal?.aborted) {
      return null;
    }

    // Load image into HTMLImageElement with timeout and abort signal
    return this.imageLoader.load(sourceResult.imageData, abortSignal);
  }

  /**
   * Detects if test mode is enabled
   */
  private detectTestMode(): boolean {
    return (
      typeof process !== 'undefined' &&
      (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true')
    );
  }

  /**
   * Clears all cached images (for cleanup)
   */
  clear(): void {
    this.cacheManager.clear();
  }

  /**
   * Gets the current cache size (for debugging/monitoring)
   */
  getCacheSize(): number {
    return this.cacheManager.size();
  }
}
