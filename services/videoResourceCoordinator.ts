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
      getImage: (index: number, abortSignal?: AbortSignal, disableGeneration?: boolean) => Promise<HTMLImageElement | null>;
    },
    signal?: AbortSignal
  ): Promise<void> {
    if (this.initialized) {
      throw new Error('Coordinator already initialized');
    }

    const startTime = performance.now();
    const totalPages = story.pages.length;
    
    // Load images in parallel batches to avoid timeout
    // Batch size of 10 to balance performance and memory usage
    const BATCH_SIZE = 10;
    let successfulLoads = 0;
    const failedPages: number[] = [];

    console.log(`🎬 Initializing video resources for ${totalPages} pages...`);

    for (let batchStart = 0; batchStart < totalPages; batchStart += BATCH_SIZE) {
      // Check abort signal before each batch
      if (signal?.aborted) {
        throw new Error('Initialization aborted');
      }

      const batchEnd = Math.min(batchStart + BATCH_SIZE, totalPages);
      
      // Load all images in the current batch in parallel
      // Use allSettled so individual failures don't block the whole batch
      const imagePromises: Promise<PromiseSettledResult<[number, HTMLImageElement | null, HTMLImageElement | null]>>[] = [];
      
      for (let i = batchStart; i < batchEnd; i++) {
        // Pass abort signal through to image loading
        // Disable generation during initialization - images should already exist!
        // This prevents 30+ second delays from Gemini API calls
        const promise = Promise.allSettled([
          imageBuffer.getImage(i, signal, true).catch(() => null), // disableGeneration = true
          i + 1 < totalPages ? imageBuffer.getImage(i + 1, signal, true).catch(() => null) : Promise.resolve(null)
        ]).then((results) => {
          const currentImage = results[0].status === 'fulfilled' ? results[0].value : null;
          const nextImage = results[1].status === 'fulfilled' ? results[1].value : null;
          return [i, currentImage, nextImage] as [number, HTMLImageElement | null, HTMLImageElement | null];
        });
        
        imagePromises.push(promise.then(
          (result) => ({ status: 'fulfilled' as const, value: result }),
          (error) => {
            console.warn(`Failed to load images for page ${i}:`, error);
            return { status: 'fulfilled' as const, value: [i, null, null] as [number, HTMLImageElement | null, HTMLImageElement | null] };
          }
        ));
      }

      // Wait for batch to complete (using allSettled ensures we get results even if some fail)
      const batchSettledResults = await Promise.all(imagePromises);
      const batchResults = batchSettledResults
        .filter((r): r is PromiseFulfilledResult<[number, HTMLImageElement | null, HTMLImageElement | null]> => 
          r.status === 'fulfilled'
        )
        .map(r => r.value);

      // Check abort signal after batch completes
      if (signal?.aborted) {
        throw new Error('Initialization aborted');
      }

      // Create renderers for this batch (even if some images failed to load)
      for (const [index, currentImage, nextImage] of batchResults) {
        this.renderers.set(index, new StaticImageRenderer(currentImage, nextImage));
        if (currentImage !== null) {
          successfulLoads++;
        } else {
          failedPages.push(index);
        }
      }
    }

    const elapsedTime = performance.now() - startTime;

    // Log warning if many images failed to load, but don't fail initialization
    if (failedPages.length > 0) {
      console.warn(
        `⚠️  Video initialization: ${successfulLoads}/${totalPages} images loaded successfully ` +
        `(${failedPages.length} failed: pages ${failedPages.slice(0, 10).join(', ')}${failedPages.length > 10 ? '...' : ''}). ` +
        `Export will continue with available images.`
      );
      
      // If less than 50% succeeded, provide more context
      if (successfulLoads < totalPages * 0.5) {
        console.warn(
          `⚠️  Low image load success rate (${((successfulLoads / totalPages) * 100).toFixed(0)}%). ` +
          `This may indicate missing imageData/imageDataPortrait fields or network issues.`
        );
      }
    }

    console.log(
      `✅ Video resource initialization complete: ${successfulLoads}/${totalPages} images loaded ` +
      `in ${elapsedTime.toFixed(0)}ms`
    );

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
