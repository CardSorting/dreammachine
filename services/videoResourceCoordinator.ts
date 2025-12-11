/**
 * Video Resource Coordinator
 * Pre-initializes and manages all video resources before rendering starts.
 * Eliminates competing async operations during frame rendering by preparing everything upfront.
 */

import { Story, StoryPage } from '../types';

/**
 * Simple static image renderer
 */
class StaticImageRenderer {
  constructor(
    private currentImage: HTMLImageElement | null,
    private nextImage: HTMLImageElement | null
  ) {}

  async render(
    ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
    story: Story,
    timeInSeconds: number,
    pageIndex: number
  ): Promise<void> {
    // This is a placeholder - actual rendering is handled in canvasRenderer
    // This class exists for compatibility
  }
}

/**
 * Coordinator that manages video resources for story rendering
 */
export class VideoResourceCoordinator {
  private renderers: Map<number, StaticImageRenderer> = new Map();
  private initialized = false;

  /**
   * Initialize all video resources for a story
   * Creates static image renderers for all pages
   * @param signal - Optional abort signal to cancel initialization
   */
  async initializeForStory(
    story: Story,
    imageBuffer: {
      getImage: (index: number) => Promise<HTMLImageElement | null>;
    },
    signal?: AbortSignal
  ): Promise<void> {
    if (this.initialized) {
      throw new Error('Coordinator already initialized');
    }

    // Create static image renderers for each page
    for (let i = 0; i < story.pages.length; i++) {
      if (signal?.aborted) {
        throw new Error('Initialization aborted');
      }

      const currentImage = await imageBuffer.getImage(i);
      const nextImage = i + 1 < story.pages.length ? await imageBuffer.getImage(i + 1) : null;
      this.renderers.set(i, new StaticImageRenderer(currentImage, nextImage));
    }

    this.initialized = true;
  }

  /**
   * Get a pre-created renderer for a page index
   */
  getRenderer(pageIndex: number): StaticImageRenderer | null {
    return this.renderers.get(pageIndex) || null;
  }

  /**
   * Cleanup all resources
   */
  dispose(): void {
    this.renderers.clear();
    this.initialized = false;
  }

  /**
   * Check if coordinator is initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }
}
