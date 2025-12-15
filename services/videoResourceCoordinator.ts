/**
 * Video Resource Coordinator
 * Memory-conscious resource management for video rendering.
 * Uses streaming/lazy loading instead of loading all images upfront.
 * 
 * Architecture:
 * - Uses unified memory management infrastructure
 * - Implements sliding window approach for memory efficiency
 * - Includes throttling and yielding for OOM prevention
 * - Provides observability through metrics
 * 
 * @module services/videoResourceCoordinator
 */

import { Story } from '../types';
import { IndexedCacheManager } from './shared/memory/BaseCacheManager';
import { EvictionStrategyFactory } from './shared/memory/EvictionStrategies';
import { BufferConfig, MemoryConfig } from './shared/memory/config';
import type { IMetricsSnapshot } from './shared/memory/interfaces';
import { yieldToMain, adaptiveDelay, hintGC } from './shared/memory/ThrottleUtils';
import { getMemoryPressureMonitor } from './shared/memory/MemoryPressureMonitor';
import { AdaptiveRateLimiter } from './shared/memory/ThrottleUtils';
import { createLogger } from './shared/logging/ImageGenerationLogger';
import { getRenderingStateTracker } from './imageBufferService/RenderingStateTracker';

const logger = createLogger('VideoResourceCoordinator');

/**
 * Delay between image loads during initialization (ms)
 * Reduced for faster initialization in high-velocity mode
 */
const INIT_DELAY_MS = 15; // Reduced from 30ms for faster startup

/**
 * How often to hint GC during initialization
 * Reduced frequency for better performance
 */
const GC_HINT_INTERVAL = 10; // Increased from 5 - less GC hints = faster

/**
 * Static image renderer wrapper
 * Holds current and next image for crossfade rendering
 */
class StaticImageRenderer {
  constructor(
    public currentImage: HTMLImageElement | null,
    public nextImage: HTMLImageElement | null
  ) {}

  /**
   * Dispose images to free memory
   */
  dispose(): void {
    if (this.currentImage) {
      this.currentImage.onload = null;
      this.currentImage.onerror = null;
      this.currentImage.src = '';
      this.currentImage = null;
    }
    if (this.nextImage) {
      this.nextImage.onload = null;
      this.nextImage.onerror = null;
      this.nextImage.src = '';
      this.nextImage = null;
    }
  }
}

/**
 * Specialized cache for StaticImageRenderer instances
 */
class RendererCache extends IndexedCacheManager<StaticImageRenderer> {
  constructor() {
    super(
      {
        ...MemoryConfig.videoResourceCache,
        componentName: 'RendererCache',
      },
      EvictionStrategyFactory.createVideoOptimized() as any
    );
  }

  protected override disposeEntry(
    key: number,
    entry: { value: StaticImageRenderer }
  ): void {
    entry.value.dispose();
  }
}

/**
 * Image buffer interface for dependency injection
 */
interface IImageBuffer {
  getImage: (index: number, abortSignal?: AbortSignal) => Promise<HTMLImageElement | null>;
}

/**
 * Coordinator that manages video resources for story rendering
 * Uses memory-conscious streaming approach with unified cache infrastructure
 * Includes throttling and yielding for OOM prevention
 */
export class VideoResourceCoordinator {
  private readonly cache: RendererCache;
  private readonly memoryMonitor = getMemoryPressureMonitor();
  private readonly rateLimiter = new AdaptiveRateLimiter({
    baseIntervalMs: 15,
    warningMultiplier: 3,
    criticalMultiplier: 6,
  });
  private initialized = false;
  private story: Story | null = null;
  private imageBuffer: IImageBuffer | null = null;
  private signal: AbortSignal | undefined;
  private loadCount = 0;

  constructor() {
    this.cache = new RendererCache();
  }

  /**
   * Initialize video resources for a story
   * MEMORY-CONSCIOUS: Only loads a small initial batch with throttling
   */
  async initializeForStory(
    story: Story,
    imageBuffer: IImageBuffer,
    signal?: AbortSignal,
    progressive: boolean = true
  ): Promise<void> {
    if (this.initialized) {
      throw new Error('Coordinator already initialized');
    }

    const startTime = performance.now();
    const totalPages = story.pages.length;
    
    // Store references for on-demand loading
    this.story = story;
    this.imageBuffer = imageBuffer;
    this.signal = signal;
    this.loadCount = 0;

    logger.info('Initializing video resources', { 
      totalPages, 
      mode: 'memory-conscious',
    });

    // Only preload first few images to start quickly and save memory
    const initialLoadCount = Math.min(BufferConfig.maxInitialPrefetch + 1, totalPages);
    let successfulLoads = 0;

    for (let i = 0; i < initialLoadCount; i++) {
      if (signal?.aborted) {
        throw new Error('Initialization aborted');
      }

      // Yield to main thread before each load
      await yieldToMain();

      try {
        // Load with throttling
        const currentImage = await this.loadWithThrottle(i, signal);
        
        // Add delay between loads
        await adaptiveDelay(INIT_DELAY_MS);
        
        const nextImage = i + 1 < totalPages 
          ? await this.loadWithThrottle(i + 1, signal)
          : null;
        
        this.cache.set(i, new StaticImageRenderer(currentImage, nextImage));
        if (currentImage !== null) {
          successfulLoads++;
        }

        // Hint GC periodically
        if (i > 0 && i % GC_HINT_INTERVAL === 0) {
          hintGC();
          await adaptiveDelay(INIT_DELAY_MS);
        }
      } catch (error) {
        logger.warn('Failed to preload image', { pageIndex: i });
        this.cache.set(i, new StaticImageRenderer(null, null));
      }
    }

    const elapsedTime = performance.now() - startTime;
    logger.info('Video resource initialization complete', {
      successfulLoads,
      initialLoadCount,
      remainingPages: totalPages - initialLoadCount,
      duration: Math.round(elapsedTime),
    });

    this.initialized = true;
  }

  /**
   * Load an image with throttling
   */
  private async loadWithThrottle(
    index: number,
    signal?: AbortSignal
  ): Promise<HTMLImageElement | null> {
    this.loadCount++;

    // Apply rate limiting under pressure
    const pressureLevel = this.memoryMonitor.getCurrentLevel();
    if (pressureLevel !== 'normal') {
      await this.rateLimiter.throttle();
    }

    return this.imageBuffer!.getImage(index, signal);
  }

  /**
   * Get or load a renderer for a page index
   * Loads on-demand if not already cached, with automatic cleanup and throttling
   */
  async getOrLoadRenderer(pageIndex: number): Promise<StaticImageRenderer | null> {
    if (!this.initialized || !this.imageBuffer || !this.story) {
      return null;
    }

    // Yield periodically to prevent blocking
    await yieldToMain();

    // Intelligent cleanup with rendering state awareness
    // During video rendering, we need to keep renderers in memory until all frames are rendered
    const renderingTracker = getRenderingStateTracker();
    const isRendering = renderingTracker.getIsRendering();
    const protectedWindow = renderingTracker.getProtectedWindow();
    const pressureLevel = this.memoryMonitor.getCurrentLevel();
    const cacheSize = this.cache.size();
    const maxSize = MemoryConfig.videoResourceCache.maxSize;
    
    // Progressive cleanup strategy similar to ImageBufferService
    if (pressureLevel === 'critical') {
      // Under critical pressure, use protected cleanup if rendering
      if (isRendering) {
        // Only evict renderers outside protected window
        // Use cleanupAroundPosition with larger buffer to protect active window
        const buffer = BufferConfig.lookbackBuffer + BufferConfig.windowSize + BufferConfig.lookaheadBuffer;
        this.cache.cleanupAroundPosition(pageIndex, buffer);
      } else {
        // Not rendering, safe to cleanup normally
        this.cache.cleanup({ currentPosition: pageIndex });
      }
    } else if (pressureLevel === 'warning' && cacheSize >= maxSize * 0.85) {
      // Progressive cleanup under warning
      this.cache.cleanup({ currentPosition: pageIndex });
    } else if (cacheSize >= maxSize * 0.95) {
      // Gentle cleanup when cache is almost full
      this.cache.cleanup({ currentPosition: pageIndex });
    }

    // Check if already cached
    const cached = this.cache.get(pageIndex);
    if (cached) {
      return cached;
    }

    // Load on-demand with throttling
    try {
      const currentImage = await this.loadWithThrottle(pageIndex, this.signal);
      
      // Add delay before loading next image
      await adaptiveDelay(10);
      
      const nextImage = pageIndex + 1 < this.story.pages.length 
        ? await this.loadWithThrottle(pageIndex + 1, this.signal)
        : null;
      
      const renderer = new StaticImageRenderer(currentImage, nextImage);
      this.cache.set(pageIndex, renderer);

      // Prefetch next pages in background only if not under pressure
      if (this.memoryMonitor.getCurrentLevel() === 'normal') {
        this.prefetchAhead(pageIndex);
      }

      return renderer;
    } catch (error) {
      logger.warn('Failed to load image on-demand', { pageIndex });
      return null;
    }
  }

  /**
   * Prefetch upcoming pages in background - AGGRESSIVE for high-velocity playback
   * Prefetches more pages ahead with reduced delays
   */
  private prefetchAhead(currentIndex: number): void {
    if (!this.imageBuffer || !this.story) return;

    // Skip prefetch under memory pressure
    if (this.memoryMonitor.getCurrentLevel() !== 'normal') {
      return;
    }

    const totalPages = this.story.pages.length;
    
    // AGGRESSIVE PREFETCHING: Increase lookahead buffer for high-velocity
    // Prefetch more pages ahead to ensure smooth playback
    const aggressiveLookahead = BufferConfig.lookaheadBuffer * 2; // Double the lookahead
    
    // Use IndexedCacheManager's prefetch capability with optimized loader
    this.cache.prefetchAround(
      currentIndex,
      aggressiveLookahead,
      async (index) => {
        if (index >= totalPages) return null;

        // Check pressure before each prefetch
        if (this.memoryMonitor.getCurrentLevel() !== 'normal') {
          return null;
        }

        // Reduced delay for faster prefetching
        await adaptiveDelay(20); // Reduced from 50ms
        
        const currentImage = await this.imageBuffer!.getImage(index, this.signal);
        if (!currentImage) return null;
        
        // Also prefetch next image for this page (for crossfade)
        const nextImage = index + 1 < totalPages 
          ? await this.imageBuffer!.getImage(index + 1, this.signal)
          : null;
        
        return new StaticImageRenderer(currentImage, nextImage);
      }
    ).catch(() => {
      // Silently fail prefetch
    });
  }

  /**
   * Get a pre-created renderer for a page index
   * For backward compatibility - prefers getOrLoadRenderer
   */
  getRenderer(pageIndex: number): StaticImageRenderer | null {
    return this.cache.get(pageIndex) ?? null;
  }

  /**
   * Cleanup all resources and free memory
   */
  dispose(): void {
    this.cache.dispose();
    this.story = null;
    this.imageBuffer = null;
    this.initialized = false;
    this.loadCount = 0;

    // Hint GC after cleanup
    hintGC();

    logger.info('VideoResourceCoordinator disposed');
  }

  /**
   * Check if coordinator is initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Get current cache size (for debugging)
   */
  getCacheSize(): number {
    return this.cache.size();
  }

  /**
   * Get metrics for observability
   */
  getMetrics(): IMetricsSnapshot {
    return this.cache.getMetrics();
  }
}
