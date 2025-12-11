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
    
    // Prefetcher needs a reference to loadImage method
    this.prefetcher = new ImagePrefetcher(
      this.cacheManager,
      this.config,
      (index) => this.loadImage(index)
    );
  }

  /**
   * Retrieves an image for a specific page index.
   * Automatically triggers prefetching for subsequent pages.
   * 
   * @param index - Page index (0-based)
   * @returns Promise resolving to HTMLImageElement or null if not found/error
   */
  async getImage(index: number): Promise<HTMLImageElement | null> {
    // 1. Cleanup old images to free memory
    this.cacheManager.cleanup(index);

    // 2. Prefetch upcoming images
    this.prefetcher.prefetch(index, this.story.pages.length);

    // 3. Get current image
    return this.loadImage(index);
  }

  /**
   * Loads an image for a specific index
   * Handles caching and pending request deduplication
   * 
   * @param index - Page index
   * @returns Promise resolving to HTMLImageElement or null
   */
  private async loadImage(index: number): Promise<HTMLImageElement | null> {
    // Check memory cache first
    if (this.cacheManager.has(index)) {
      return this.cacheManager.get(index)!;
    }

    // Check pending requests (deduplicate concurrent requests)
    if (this.cacheManager.isPending(index)) {
      return this.cacheManager.getPending(index)!;
    }

    // Start loading
    const promise = this.loadImageInternal(index);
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
   */
  private async loadImageInternal(index: number): Promise<HTMLImageElement | null> {
    // Resolve image source (page data, cache, or generation)
    const sourceResult = await this.sourceResolver.resolve(index);
    if (!sourceResult || !sourceResult.imageData) {
      return null;
    }

    // Load image into HTMLImageElement
    return this.imageLoader.load(sourceResult.imageData);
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
