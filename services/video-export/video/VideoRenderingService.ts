/**
 * Video Rendering Service
 * Handles frame rendering orchestration with image loading and page management
 */

import { Story } from '../../../types';
import { drawFrame } from '../../../utils/canvasRenderer';
import { ImageBufferService } from '../../imageBufferService';
import { VideoResourceCoordinator } from '../../videoResourceCoordinator';
import { PageIndexCache } from '../../../utils/pageIndexUtils';
import { IVideoRenderingService } from '../core/interfaces';

/**
 * Video rendering service implementation
 */
export class VideoRenderingService implements IVideoRenderingService {
  private imageBuffer: ImageBufferService | null = null;
  private videoCoordinator: VideoResourceCoordinator | null = null;
  private pageIndexCache: PageIndexCache | null = null;
  private story: Story | null = null;

  /**
   * Initialize rendering service with story data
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

    // Initialize video coordinator if not in test mode
    if (!isTestMode) {
      try {
        await videoCoordinator.initializeForStory(story, imageBuffer);
      } catch (error) {
        console.error('Failed to initialize video resources:', error);
        // Continue with rendering - will fallback to static images
      }
    }

    // Prefetch images for first few frames (optimization)
    const prefetchWindow = Math.min(3, story.pages.length);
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

    // Get renderer for this page
    const pageRenderer = renderer || this.videoCoordinator?.getRenderer(activePageIndex) || null;

    // Render frame using existing drawFrame utility
    await drawFrame({
      ctx,
      story,
      timeInSeconds,
      currentImage,
      nextImage,
      renderer: pageRenderer,
    });
  }

  /**
   * Get images for a frame at a specific time
   */
  async getFrameImages(timeInSeconds: number): Promise<{
    currentImage: HTMLImageElement | null;
    nextImage: HTMLImageElement | null;
  }> {
    if (!this.story || !this.imageBuffer || !this.pageIndexCache) {
      throw new Error('Rendering service not initialized');
    }

    const activePageIndex = this.pageIndexCache.findActivePage(timeInSeconds);

    // Fetch current image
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
   * Dispose resources
   */
  dispose(): void {
    this.imageBuffer = null;
    this.videoCoordinator = null;
    this.pageIndexCache = null;
    this.story = null;
  }
}
