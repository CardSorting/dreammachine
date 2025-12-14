/**
 * Main service for managing image buffering and caching
 * Orchestrates all image loading, caching, and prefetching operations
 * 
 * Features:
 * - Memory-conscious caching with automatic cleanup
 * - Backpressure control to prevent OOM
 * - Deduplication of concurrent requests
 * - Intelligent prefetching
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
import {
  getImageLoadingBackpressure,
  getMemoryPressureMonitor,
  type BackpressureStats,
  type MemoryPressureLevel,
} from '../shared/memory';
import { createLogger } from '../shared/logging';
import { getRenderingStateTracker } from './RenderingStateTracker';

const logger = createLogger('ImageBufferService');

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
  private readonly backpressure = getImageLoadingBackpressure();
  private readonly memoryMonitor = getMemoryPressureMonitor();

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

    // Log initial state
    logger.debug('ImageBufferService initialized', {
      storyId: story.id,
      pageCount: story.pages.length,
      usePortrait,
    });
  }

  /**
   * Retrieves an image for a specific page index.
   * Automatically triggers prefetching for subsequent pages.
   * Uses backpressure control to prevent memory issues.
   * 
   * BALANCED APPROACH: Graceful cleanup that protects active rendering window
   * 
   * @param index - Page index (0-based)
   * @param abortSignal - Optional abort signal to cancel loading
   * @returns Promise resolving to HTMLImageElement or null if not found/error
   */
  async getImage(
    index: number,
    abortSignal?: AbortSignal
  ): Promise<HTMLImageElement | null> {
    // Check abort signal before starting
    if (abortSignal?.aborted) {
      return null;
    }

    // Update rendering state tracker
    const renderingTracker = getRenderingStateTracker();
    renderingTracker.updateCurrentPage(index);

    // 1. Intelligent cleanup with rendering awareness
    // Only cleanup when necessary, protecting active rendering window
    const pressureLevel = this.memoryMonitor.getCurrentLevel();
    const cacheSize = this.cacheManager.size();
    const maxSize = this.cacheManager.maxSize();
    const isRendering = renderingTracker.getIsRendering();
    
    // Progressive cleanup strategy:
    // - Critical pressure: Aggressive cleanup (but still protect rendering window if possible)
    // - Warning pressure: Moderate cleanup with protection
    // - Normal pressure: Only cleanup when cache is very full
    if (pressureLevel === 'critical') {
      // Under critical pressure, we need to free memory
      // But still try to protect rendering window if rendering
      if (isRendering) {
        // Use protected cleanup that respects rendering window
        this.cacheManager.cleanup(index, false);
        logger.warn('Critical memory pressure - protected cleanup during rendering', { 
          index, 
          cacheSize,
          maxSize 
        });
      } else {
        // Not rendering, safe to clear
        this.cacheManager.clear();
        logger.warn('Critical memory pressure - full cleanup', { index });
      }
    } else if (pressureLevel === 'warning') {
      // Under warning, use progressive cleanup
      if (cacheSize >= maxSize * 0.85) {
        // Only cleanup if cache is getting quite full
        const evicted = this.cacheManager.cleanup(index, false);
        if (evicted > 0) {
          logger.debug('Warning pressure - progressive cleanup', { 
            index, 
            evicted,
            cacheSize,
            maxSize 
          });
        }
      }
    } else if (cacheSize >= maxSize * 0.95) {
      // Normal pressure but cache is almost full - gentle cleanup
      const evicted = this.cacheManager.cleanup(index, false);
      if (evicted > 0) {
        logger.debug('Cache near capacity - gentle cleanup', { 
          index, 
          evicted,
          cacheSize,
          maxSize 
        });
      }
    }
    // Otherwise, skip cleanup to maximize cache hit rate during rendering

    // 2. Intelligent prefetching based on rendering state and pressure
    if (!abortSignal?.aborted && pressureLevel === 'normal') {
      // Prefetch upcoming images (prefetcher handles window size internally)
      this.prefetcher.prefetch(index, this.story.pages.length);
    }

    // 3. Get current image with backpressure control and graceful reload
    try {
      return await this.loadImageWithBackpressure(index, abortSignal);
    } catch (error) {
      // If image was evicted during loading, try to reload once
      if (error instanceof Error && error.message.includes('evicted')) {
        logger.debug('Image evicted during load, retrying', { index });
        return this.loadImageWithBackpressure(index, abortSignal);
      }
      throw error;
    }
  }

  /**
   * Load image with backpressure control
   */
  private async loadImageWithBackpressure(
    index: number,
    abortSignal?: AbortSignal
  ): Promise<HTMLImageElement | null> {
    // Use backpressure controller to limit concurrent loads
    return this.backpressure.execute(async () => {
      return this.loadImage(index, abortSignal);
    });
  }

  /**
   * Loads an image for a specific index
   * Handles caching and pending request deduplication
   * 
   * @param index - Page index
   * @param abortSignal - Optional abort signal for cancellation
   * @returns Promise resolving to HTMLImageElement or null
   */
  private async loadImage(
    index: number,
    abortSignal?: AbortSignal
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
    const promise = this.loadImageInternal(index, abortSignal);
    this.cacheManager.setPending(index, promise);

    try {
      const result = await promise;
      if (result) {
        this.cacheManager.set(index, result);
      }
      return result;
    } catch (error) {
      // Report memory pressure if we get errors that might indicate OOM
      if (error instanceof Error && 
          (error.message.includes('memory') || error.message.includes('allocation'))) {
        this.backpressure.reportPressure('critical');
      }
      throw error;
    } finally {
      this.cacheManager.removePending(index);
    }
  }

  /**
   * Internal method to load an image from source
   * Resolves image data and loads it into HTMLImageElement
   * Uses queue-based generation for on-demand image creation
   * 
   * @param index - Page index
   * @param abortSignal - Optional abort signal for cancellation
   * @returns Promise resolving to HTMLImageElement or null
   */
  private async loadImageInternal(
    index: number,
    abortSignal?: AbortSignal
  ): Promise<HTMLImageElement | null> {
    // Check abort signal before starting
    if (abortSignal?.aborted) {
      return null;
    }

    // Resolve image source (page data, cache, or queue-based generation)
    const sourceResult = await this.sourceResolver.resolve(index, abortSignal);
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
    logger.debug('Cache cleared');
  }

  /**
   * Gets the current cache size (for debugging/monitoring)
   */
  getCacheSize(): number {
    return this.cacheManager.size();
  }

  /**
   * Get backpressure statistics for observability
   */
  getBackpressureStats(): BackpressureStats {
    return this.backpressure.getStats();
  }

  /**
   * Get current memory pressure level
   */
  getMemoryPressureLevel(): MemoryPressureLevel {
    return this.memoryMonitor.getCurrentLevel();
  }

  /**
   * Get comprehensive service metrics
   */
  getMetrics(): {
    cache: ReturnType<ImageCacheManager['getMetrics']>;
    memory: ReturnType<ImageCacheManager['getMemoryUsage']>;
    backpressure: BackpressureStats;
    pressureLevel: MemoryPressureLevel;
  } {
    return {
      cache: this.cacheManager.getMetrics(),
      memory: this.cacheManager.getMemoryUsage(),
      backpressure: this.backpressure.getStats(),
      pressureLevel: this.memoryMonitor.getCurrentLevel(),
    };
  }

  /**
   * Dispose the service and free resources
   */
  dispose(): void {
    this.cacheManager.dispose();
    logger.info('ImageBufferService disposed', {
      finalStats: this.getBackpressureStats(),
    });
  }
}
