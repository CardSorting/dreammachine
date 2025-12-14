/**
 * Video Rendering Service
 * Handles frame rendering orchestration with image loading and page management
 * 
 * MEMORY-CONSCIOUS: Uses streaming approach to avoid loading all images at once
 * Includes throttling and yielding to prevent OOM and UI freezes
 * 
 * @module services/video-export/video/VideoRenderingService
 */

import { Story } from '../../../types';
import { drawFrame } from '../../../utils/canvasRenderer';
import { ImageBufferService } from '../../imageBufferService';
import { VideoResourceCoordinator } from '../../videoResourceCoordinator';
import { PageIndexCache } from '../../../utils/pageIndexUtils';
import { IVideoRenderingService } from '../core/interfaces';
import { 
  yieldToMain,
  yieldUnderPressure,
  adaptiveDelay,
  hintGC,
  AdaptiveRateLimiter,
  getMemoryPressureMonitor,
} from '../../shared/memory';
import { createLogger } from '../../shared/logging';
import { getRenderingStateTracker } from '../../imageBufferService/RenderingStateTracker';
import { COMPRESSED_CROSSFADE_DURATION } from '../core/timingCompression';

const logger = createLogger('VideoRenderingService');

/**
 * Maximum images to prefetch at initialization
 * Increased for high-velocity playback - aggressive prefetching
 */
const MAX_INITIAL_PREFETCH = 5; // Increased from 2 for faster transitions

/**
 * How often to yield to main thread during rendering (every N frames)
 * Reduced for faster processing - only yield when necessary
 */
const YIELD_INTERVAL = 10; // Increased from 5 - less yielding = faster rendering

/**
 * How often to hint GC (every N page transitions)
 * Reduced frequency for better performance
 */
const GC_HINT_INTERVAL = 20; // Increased from 10 - less GC hints = faster rendering

/**
 * Video rendering service implementation
 * Includes throttling for memory-conscious rendering
 */
export class VideoRenderingService implements IVideoRenderingService {
  private imageBuffer: ImageBufferService | null = null;
  private videoCoordinator: VideoResourceCoordinator | null = null;
  private pageIndexCache: PageIndexCache | null = null;
  private story: Story | null = null;
  private lastRenderedIndex = -1;
  private frameCount = 0;
  private readonly rateLimiter = new AdaptiveRateLimiter({
    baseIntervalMs: 5,
    warningMultiplier: 3,
    criticalMultiplier: 8,
  });
  private readonly memoryMonitor = getMemoryPressureMonitor();

  /**
   * Initialize rendering service with story data
   * MEMORY-CONSCIOUS: Only prefetches a minimal number of images with throttling
   * Tracks rendering state for intelligent cache management
   */
  async initialize(
    story: Story,
    imageBuffer: ImageBufferService,
    videoCoordinator: VideoResourceCoordinator,
    isTestMode: boolean
  ): Promise<void> {
    this.story = story;
    this.imageBuffer = imageBuffer;
    this.videoCoordinator = videoCoordinator;
    this.pageIndexCache = new PageIndexCache(story.pages);
    this.frameCount = 0;

    // Start tracking rendering state
    const renderingTracker = getRenderingStateTracker();
    renderingTracker.startRendering(story.pages.length);

    // Note: Video coordinator is initialized by the orchestrator before this service is initialized
    // We just need to verify it's ready (or handle gracefully if not)
    if (!isTestMode && !videoCoordinator.isInitialized()) {
      logger.warn('Video coordinator not initialized - rendering will fallback to static images');
    }

    // AGGRESSIVE PREFETCHING: Prefetch more images upfront for high-velocity playback
    // Reduced delays for faster initialization
    const prefetchWindow = Math.min(MAX_INITIAL_PREFETCH, story.pages.length);
    const prefetchPromises: Promise<HTMLImageElement | null>[] = [];
    
    // Prefetch in parallel for faster startup
    for (let i = 0; i < prefetchWindow; i++) {
      prefetchPromises.push(imageBuffer.getImage(i));
    }
    
    // Wait for all prefetches in parallel (faster than sequential)
    await Promise.allSettled(prefetchPromises);

    logger.debug('VideoRenderingService initialized', {
      storyId: story.id,
      prefetchedImages: prefetchWindow,
    });
  }

  /**
   * Render a frame to canvas
   */
  async renderFrame(
    ctx: CanvasRenderingContext2D,
    story: Story,
    timeInSeconds: number,
    currentImage: HTMLImageElement | null,
    nextImage: HTMLImageElement | null,
    renderer?: any
  ): Promise<void> {
    if (!this.pageIndexCache) {
      throw new Error('Rendering service not initialized');
    }

    // Find active page using cached page index finder
    const activePageIndex = this.pageIndexCache.findActivePage(timeInSeconds);

    // Render frame using existing drawFrame utility
    await drawFrame({
      ctx,
      story,
      timeInSeconds,
      currentImage,
      nextImage,
    });
  }

  /**
   * Get images for a frame at a specific time
   * MEMORY-CONSCIOUS: Only loads needed images, releases old ones
   * Includes throttling and GC hints on page transitions
   */
  async getFrameImages(timeInSeconds: number): Promise<{
    currentImage: HTMLImageElement | null;
    nextImage: HTMLImageElement | null;
  }> {
    if (!this.story || !this.imageBuffer || !this.pageIndexCache) {
      throw new Error('Rendering service not initialized');
    }

    this.frameCount++;

    // Yield periodically to prevent UI freeze
    if (this.frameCount % YIELD_INTERVAL === 0) {
      await yieldUnderPressure(5);
    }

    // Apply rate limiting under memory pressure
    const pressureLevel = this.memoryMonitor.getCurrentLevel();
    if (pressureLevel !== 'normal') {
      await this.rateLimiter.throttle();
    }

    const activePageIndex = this.pageIndexCache.findActivePage(timeInSeconds);

    // Track page transitions for cleanup and GC hints
    const isPageTransition = activePageIndex !== this.lastRenderedIndex;
    if (isPageTransition) {
      this.lastRenderedIndex = activePageIndex;

      // Hint GC every N page transitions
      if (activePageIndex > 0 && activePageIndex % GC_HINT_INTERVAL === 0) {
        hintGC();
        await yieldToMain();
        logger.debug('GC hint triggered at page transition', { pageIndex: activePageIndex });
      }
    }

    // Fetch current image (on-demand loading via ImageBufferService)
    const currentImage = await this.imageBuffer.getImage(activePageIndex);

    // AGGRESSIVE LOOK-AHEAD: Always prefetch next image for ultra-fast transitions
    // For high-velocity playback, we want next image ready immediately
    let nextImage: HTMLImageElement | null = null;
    if (activePageIndex + 1 < this.story.pages.length) {
      const nextPage = this.story.pages[activePageIndex + 1];
      const nextStartTime = nextPage.startTime;
      
      // Ultra-aggressive: Always prefetch if we're within 2x crossfade duration
      // This ensures smooth transitions even at 0.1s crossfade speed
      const lookAheadThreshold = COMPRESSED_CROSSFADE_DURATION * 3; // 0.3s for 0.1s crossfade
      
      // For high-velocity, prefetch more aggressively
      if (nextStartTime && nextStartTime - timeInSeconds < lookAheadThreshold) {
        // Skip delay under normal pressure for faster loading
        if (pressureLevel === 'normal') {
          // Load immediately without delay for maximum speed
          nextImage = await this.imageBuffer.getImage(activePageIndex + 1);
        } else {
          // Only delay under memory pressure
          await adaptiveDelay(5); // Reduced from 10ms
          nextImage = await this.imageBuffer.getImage(activePageIndex + 1);
        }
      } else if (nextStartTime && nextStartTime - timeInSeconds < lookAheadThreshold * 2) {
        // Prefetch even earlier for high-velocity - start loading ahead of time
        // This ensures image is ready when transition starts
        this.imageBuffer.getImage(activePageIndex + 1).then(img => {
          // Prefetch in background, will be used when transition starts
        }).catch(() => {
          // Ignore prefetch errors
        });
      }
    }

    return { currentImage, nextImage };
  }

  /**
   * Dispose resources and free memory
   */
  dispose(): void {
    // Stop tracking rendering state
    const renderingTracker = getRenderingStateTracker();
    renderingTracker.stopRendering();

    // Clear the image buffer cache to free memory
    if (this.imageBuffer) {
      this.imageBuffer.clear();
    }
    
    this.imageBuffer = null;
    this.videoCoordinator = null;
    this.pageIndexCache = null;
    this.story = null;
    this.lastRenderedIndex = -1;
    this.frameCount = 0;

    // Hint GC after clearing
    hintGC();
    
    logger.info('VideoRenderingService disposed');
  }
}
