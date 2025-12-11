/**
 * Video Resource Coordinator
 * Pre-initializes and manages all video resources (extractors, renderers) before rendering starts.
 * Eliminates competing async operations during frame rendering by preparing everything upfront.
 */

import { Story, StoryPage } from '../types';
import { VeoVideoFrameExtractor } from '../lib/veo/client/veoVideoFrameExtractor';
import { IRenderer, StaticImageRenderer, VeoVideoRenderer, VeoTransitionRenderer } from '../utils/veoVideoRenderer';
import { createVideoCoordinationService } from './video-coordination';

/**
 * Coordinator that manages video resources for story rendering
 */
export class VideoResourceCoordinator {
  private extractors: Map<string, VeoVideoFrameExtractor> = new Map();
  private renderers: Map<number, IRenderer> = new Map();
  private initialized = false;
  private coordinationService = createVideoCoordinationService();

  /**
   * Initialize all video resources for a story
   * Scans pages, identifies unique video URLs, and pre-initializes extractors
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

    // 1. Identify all unique video URLs
    const videoUrls = new Set<string>();
    const pageVideoMap = new Map<number, { url: string; useAsTransition: boolean; nextPage?: StoryPage }>();

    for (let i = 0; i < story.pages.length; i++) {
      const page = story.pages[i];
      if (page.videoUrl && page.videoGenerationStatus === 'complete') {
        videoUrls.add(page.videoUrl);
        pageVideoMap.set(i, {
          url: page.videoUrl,
          useAsTransition: page.useAsTransition || false,
          nextPage: i + 1 < story.pages.length ? story.pages[i + 1] : undefined,
        });
      }
    }

    // 2. Pre-initialize all extractors in parallel using coordination service
    // Add timeout to prevent hanging on Veo collision/timeout issues
    const EXTRACTOR_TIMEOUT_MS = 15000; // 15 seconds per extractor
    const extractorPromises = Array.from(videoUrls).map(async (url) => {
      // Check abort signal before starting
      if (signal?.aborted) {
        throw new Error('Initialization aborted');
      }

      try {
        const extractorPromise = this.coordinationService.getFrameExtractor(url);
        const timeoutPromise = new Promise<never>((_, reject) => {
          const timeoutId = setTimeout(() => {
            reject(new Error(`Extractor initialization timed out for ${url}`));
          }, EXTRACTOR_TIMEOUT_MS);

          // Clear timeout if aborted
          if (signal) {
            signal.addEventListener('abort', () => {
              clearTimeout(timeoutId);
              reject(new Error('Initialization aborted'));
            });
          }
        });

        const extractor = await Promise.race([extractorPromise, timeoutPromise]);
        
        // Check abort signal after completion
        if (signal?.aborted) {
          throw new Error('Initialization aborted');
        }

        // Cast to VeoVideoFrameExtractor for compatibility (coordination service returns IFrameExtractor)
        this.extractors.set(url, extractor as VeoVideoFrameExtractor);
      } catch (error) {
        // Don't log abort errors as they're expected
        if (!signal?.aborted && !(error instanceof Error && error.message.includes('aborted'))) {
          console.error(`Failed to initialize extractor for ${url}:`, error);
        }
        // Continue with other extractors even if one fails
      }
    });

    // Use Promise.allSettled to ensure all promises complete (even if some fail)
    await Promise.allSettled(extractorPromises);

    // 3. Create renderers for each page
    for (let i = 0; i < story.pages.length; i++) {
      const page = story.pages[i];
      const videoInfo = pageVideoMap.get(i);

      if (videoInfo) {
        const extractor = this.extractors.get(videoInfo.url);
        if (!extractor) {
          console.warn(`Extractor not found for ${videoInfo.url}, using static image renderer`);
          // Fallback to static image renderer
          const currentImage = await imageBuffer.getImage(i);
          const nextImage = videoInfo.nextPage ? await imageBuffer.getImage(i + 1) : null;
          this.renderers.set(i, new StaticImageRenderer(currentImage, nextImage));
          continue;
        }

        const pageStartTime = page.startTime || 0;

        if (videoInfo.useAsTransition && videoInfo.nextPage) {
          // Transition renderer
          const startImage = await imageBuffer.getImage(i);
          const endImage = await imageBuffer.getImage(i + 1);
          const transitionDuration = 8; // Veo videos are typically 8 seconds
          this.renderers.set(
            i,
            new VeoTransitionRenderer(
              videoInfo.url,
              pageStartTime,
              transitionDuration,
              startImage,
              endImage,
              extractor
            )
          );
        } else {
          // Regular video renderer
          this.renderers.set(i, new VeoVideoRenderer(videoInfo.url, pageStartTime, extractor));
        }
      } else {
        // Static image renderer
        const currentImage = await imageBuffer.getImage(i);
        const nextImage = i + 1 < story.pages.length ? await imageBuffer.getImage(i + 1) : null;
        this.renderers.set(i, new StaticImageRenderer(currentImage, nextImage));
      }
    }

    this.initialized = true;
  }

  /**
   * Get a pre-initialized extractor for a video URL
   */
  getExtractor(videoUrl: string): VeoVideoFrameExtractor | null {
    return this.extractors.get(videoUrl) || null;
  }

  /**
   * Get a pre-created renderer for a page index
   */
  getRenderer(pageIndex: number): IRenderer | null {
    return this.renderers.get(pageIndex) || null;
  }

  /**
   * Cleanup all resources
   */
  dispose(): void {
    // Dispose all extractors
    for (const extractor of this.extractors.values()) {
      extractor.dispose();
    }
    this.extractors.clear();

    // Dispose renderers that have dispose methods
    for (const renderer of this.renderers.values()) {
      if ('dispose' in renderer && typeof (renderer as any).dispose === 'function') {
        (renderer as any).dispose();
      }
    }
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
