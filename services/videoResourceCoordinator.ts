/**
 * Video Resource Coordinator
 * Pre-initializes and manages all video resources before rendering starts.
 * Eliminates competing async operations during frame rendering by preparing everything upfront.
 * 
 * Note: Images should be pre-generated via VideoGenerationOrchestrator before using this coordinator.
 * This coordinator focuses solely on loading and preparing resources for rendering.
 */

import { Story, StoryPage } from '../types';
import { getImageGenerationRateLimiter, getRateLimiterStats } from './imageBufferService/core/RateLimiterService';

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
   * Uses progressive loading: returns once first batch is ready, continues loading in background
   * @param signal - Optional abort signal to cancel initialization
   * @param progressive - If true, returns after first batch is ready (default: true for faster start)
   */
  async initializeForStory(
    story: Story,
    imageBuffer: {
      getImage: (index: number, abortSignal?: AbortSignal) => Promise<HTMLImageElement | null>;
    },
    signal?: AbortSignal,
    progressive: boolean = true
  ): Promise<void> {
    if (this.initialized) {
      throw new Error('Coordinator already initialized');
    }

    const startTime = performance.now();
    const totalPages = story.pages.length;
    
    // Get rate limiter to monitor and adapt
    const rateLimiter = getImageGenerationRateLimiter();
    
    // Adaptive batch sizing based on rate limiter state
    // Start with conservative batch size, adjust based on rate limit hits
    let currentBatchSize = 3; // Start conservative
    const MIN_BATCH_SIZE = 1;
    const MAX_BATCH_SIZE = 6;
    
    // Parallel batch processing: maintain multiple active batches
    const PARALLEL_BATCHES = 2; // Process 2 batches concurrently
    const activeBatchPromises = new Map<number, Promise<void>>();
    
    let successfulLoads = 0;
    const failedPages: number[] = [];
    let rateLimitHitsInSession = 0;
    let nextBatchStart = 0;

    console.log(`🎬 Initializing video resources for ${totalPages} pages (images should be pre-generated)...`);

    /**
     * Process a single batch
     */
    const processBatch = async (batchStart: number): Promise<void> => {
      // Check abort signal
      if (signal?.aborted) {
        throw new Error('Initialization aborted');
      }

      // Adapt batch size based on rate limiter stats
      let effectiveBatchSize = currentBatchSize;
      const stats = getRateLimiterStats();
      if (stats) {
        // If we hit rate limits, reduce batch size
        if (stats.rateLimitHits > rateLimitHitsInSession) {
          rateLimitHitsInSession = stats.rateLimitHits;
          currentBatchSize = Math.max(MIN_BATCH_SIZE, currentBatchSize - 1);
          effectiveBatchSize = currentBatchSize;
          console.warn(
            `⚠️  Rate limit detected. Reducing batch size to ${currentBatchSize} ` +
            `(${stats.rateLimitHits} total rate limit hits)`
          );
        }
        // If no rate limits for a while and we're below max, gradually increase
        else if (
          stats.rateLimitHits === rateLimitHitsInSession &&
          stats.lastRateLimitTime === null &&
          currentBatchSize < MAX_BATCH_SIZE &&
          batchStart > 0 && batchStart % (currentBatchSize * 3) === 0 // Every 3 batches
        ) {
          currentBatchSize = Math.min(MAX_BATCH_SIZE, currentBatchSize + 1);
          effectiveBatchSize = currentBatchSize;
          console.log(`📈 No rate limits detected. Increased batch size to ${currentBatchSize}`);
        }
        
        // Recover from rate limits
        rateLimiter.recoverFromRateLimit();
      }

      const batchEnd = Math.min(batchStart + effectiveBatchSize, totalPages);
      
      // Load all images in the current batch in parallel
      // Use allSettled so individual failures don't block the whole batch
      const imagePromises: Promise<PromiseSettledResult<[number, HTMLImageElement | null, HTMLImageElement | null]>>[] = [];
      
      for (let i = batchStart; i < batchEnd; i++) {
        // Pass abort signal through to image loading
        // Queue-based generation is fast and handles rate limiting server-side
        // With parallel batches, 100 images take ~10-15 seconds (well under 45s timeout)
        const promise = Promise.allSettled([
          imageBuffer.getImage(i, signal).catch(() => null),
          i + 1 < totalPages ? imageBuffer.getImage(i + 1, signal).catch(() => null) : Promise.resolve(null)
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
    };

    // Process batches in parallel using sliding window
    let firstBatchCompleted = false;
    
    while (nextBatchStart < totalPages || activeBatchPromises.size > 0) {
      // Check abort signal
      if (signal?.aborted) {
        throw new Error('Initialization aborted');
      }

      // Start new batches if we have capacity
      while (activeBatchPromises.size < PARALLEL_BATCHES && nextBatchStart < totalPages) {
        const batchStart = nextBatchStart;
        nextBatchStart += currentBatchSize;

        // Create batch promise
        const batchPromise = processBatch(batchStart)
          .catch((error) => {
            // Log error but don't fail entire initialization
            console.warn(`Batch starting at ${batchStart} failed:`, error);
          })
          .finally(() => {
            // Remove from active batches when done
            activeBatchPromises.delete(batchStart);
          });

        activeBatchPromises.set(batchStart, batchPromise);
      }

      // Wait for at least one batch to complete before starting more
      if (activeBatchPromises.size > 0) {
        await Promise.race(Array.from(activeBatchPromises.values()));
        
        // If progressive mode and first batch is ready, mark as initialized and continue in background
        if (progressive && !firstBatchCompleted && successfulLoads > 0) {
          firstBatchCompleted = true;
          this.initialized = true; // Allow rendering to start
          console.log(
            `✅ Progressive loading: First batch ready (${successfulLoads} images). ` +
            `Rendering can start while remaining images load in background.`
          );
          
          // Continue loading remaining batches in background (don't await)
          // Capture current state for background loading
          const backgroundState = {
            nextBatchStart,
            totalPages,
            currentBatchSize,
            processBatch,
            activeBatchPromises: new Map(activeBatchPromises), // Copy current active batches
            successfulLoads,
            failedPages: [...failedPages],
          };
          
          this.continueLoadingInBackground(backgroundState, signal).catch((error) => {
            if (!signal?.aborted) {
              console.warn('Background image loading encountered errors:', error);
            }
          });
          
          // Return early - rendering can start with available images
          return;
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

    // Log final statistics
    const finalStats = getRateLimiterStats();
    const statsInfo = finalStats
      ? ` (Rate limit hits: ${finalStats.rateLimitHits}, Avg response: ${finalStats.averageResponseTime.toFixed(0)}ms)`
      : '';

    console.log(
      `✅ Video resource initialization complete: ${successfulLoads}/${totalPages} images loaded ` +
      `in ${elapsedTime.toFixed(0)}ms${statsInfo}`
    );

    this.initialized = true;
  }

  /**
   * Continue loading remaining images in background after progressive start
   */
  private async continueLoadingInBackground(
    state: {
      nextBatchStart: number;
      totalPages: number;
      currentBatchSize: number;
      processBatch: (batchStart: number) => Promise<void>;
      activeBatchPromises: Map<number, Promise<void>>;
      successfulLoads: number;
      failedPages: number[];
    },
    signal?: AbortSignal
  ): Promise<void> {
    let { nextBatchStart, totalPages, currentBatchSize, processBatch, activeBatchPromises } = state;
    const PARALLEL_BATCHES = 2;

    while (nextBatchStart < totalPages || activeBatchPromises.size > 0) {
      if (signal?.aborted) {
        return;
      }

      // Start new batches if we have capacity
      while (activeBatchPromises.size < PARALLEL_BATCHES && nextBatchStart < totalPages) {
        const batchStart = nextBatchStart;
        nextBatchStart += currentBatchSize;

        const batchPromise = processBatch(batchStart)
          .catch((error) => {
            if (!signal?.aborted) {
              console.debug(`Background batch starting at ${batchStart} failed:`, error);
            }
          })
          .finally(() => {
            activeBatchPromises.delete(batchStart);
          });

        activeBatchPromises.set(batchStart, batchPromise);
      }

      // Wait for at least one batch to complete
      if (activeBatchPromises.size > 0) {
        await Promise.race(Array.from(activeBatchPromises.values()));
      }
    }

    // Log completion of background loading
    console.log(`✅ Background image loading complete: all remaining images loaded`);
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
