/**
 * Video Rendering Service
 * Handles frame rendering orchestration with image loading and page management
 * 
 * MEMORY-CONSCIOUS: Uses streaming approach to avoid loading all images at once
 */

import { Story } from '../../../types';
import { drawFrame } from '../../../utils/canvasRenderer';
import { ImageBufferService } from '../../imageBufferService';
import { VideoResourceCoordinator } from '../../videoResourceCoordinator';
import { PageIndexCache } from '../../../utils/pageIndexUtils';
import { IVideoRenderingService } from '../core/interfaces';

/**
 * Maximum images to prefetch at initialization
 * Kept low to prevent OOM
 */
const MAX_INITIAL_PREFETCH = 2;

/**
 * Video rendering service implementation
 */
export class VideoRenderingService implements IVideoRenderingService {
  private imageBuffer: ImageBufferService | null = null;
  private videoCoordinator: VideoResourceCoordinator | null = null;
  private pageIndexCache: PageIndexCache | null = null;
  private story: Story | null = null;
  private lastRenderedIndex = -1;

  /**
   * Initialize rendering service with story data
   * MEMORY-CONSCIOUS: Only prefetches a minimal number of images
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

    // Note: Video coordinator is initialized by the orchestrator before this service is initialized
    // We just need to verify it's ready (or handle gracefully if not)
    if (!isTestMode && !videoCoordinator.isInitialized()) {
      console.warn('Video coordinator not initialized - rendering will fallback to static images');
    }

    // MEMORY-CONSCIOUS: Only prefetch first 2 images to start quickly
    // Additional images are loaded on-demand during rendering
    const prefetchWindow = Math.min(MAX_INITIAL_PREFETCH, story.pages.length);
    const prefetchPromises: Promise<HTMLImageElement | null>[] = [];
    for (let i = 0; i < prefetchWindow; i++) {
      prefetchPromises.push(imageBuffer.getImage(i));
    }
    await Promise.all(prefetchPromises);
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
   */
  async getFrameImages(timeInSeconds: number): Promise<{
    currentImage: HTMLImageElement | null;
    nextImage: HTMLImageElement | null;
  }> {
    if (!this.story || !this.imageBuffer || !this.pageIndexCache) {
      throw new Error('Rendering service not initialized');
    }

    const activePageIndex = this.pageIndexCache.findActivePage(timeInSeconds);

    // Track page transitions for potential cleanup
    if (activePageIndex !== this.lastRenderedIndex) {
      this.lastRenderedIndex = activePageIndex;
    }

    // Fetch current image (on-demand loading via ImageBufferService)
    const currentImage = await this.imageBuffer.getImage(activePageIndex);

    // Look ahead for crossfade - only fetch if close to transition
    let nextImage: HTMLImageElement | null = null;
    if (activePageIndex + 1 < this.story.pages.length) {
      const nextPage = this.story.pages[activePageIndex + 1];
      const nextStartTime = nextPage.startTime;
      if (nextStartTime && nextStartTime - timeInSeconds < 2.0) {
        nextImage = await this.imageBuffer.getImage(activePageIndex + 1);
      }
    }

    return { currentImage, nextImage };
  }

  /**
   * Dispose resources and free memory
   */
  dispose(): void {
    // Clear the image buffer cache to free memory
    if (this.imageBuffer) {
      this.imageBuffer.clear();
    }
    
    this.imageBuffer = null;
    this.videoCoordinator = null;
    this.pageIndexCache = null;
    this.story = null;
    this.lastRenderedIndex = -1;
    
    console.log('🧹 VideoRenderingService disposed');
  }
}
