/**
 * Veo video rendering strategies
 * Strategy pattern for different rendering approaches
 */

import { Story, StoryPage } from '../types';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './canvasRenderer';
import { VeoVideoFrameExtractor } from '../lib/veo/client/veoVideoFrameExtractor';
import type { ExtractedFrame } from '../lib/veo/client/veoVideoFrameExtractor';
import {
  drawImageToCanvas,
  fillCanvasBackground,
  drawImageDataToCanvas,
} from './renderUtils';

/**
 * Base renderer interface
 */
export interface IRenderer {
  render(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    story: Story,
    timeInSeconds: number,
    activePageIndex: number
  ): Promise<void>;
}

/**
 * Static image renderer (current implementation)
 */
export class StaticImageRenderer implements IRenderer {
  private currentImage: HTMLImageElement | null = null;
  private nextImage: HTMLImageElement | null = null;

  constructor(
    currentImage: HTMLImageElement | null,
    nextImage: HTMLImageElement | null
  ) {
    this.currentImage = currentImage;
    this.nextImage = nextImage;
  }

  async render(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    story: Story,
    timeInSeconds: number,
    activePageIndex: number
  ): Promise<void> {
    const currentPage = story.pages[activePageIndex];
    const nextPageIndex = activePageIndex + 1 < story.pages.length ? activePageIndex + 1 : -1;
    const nextPage = nextPageIndex !== -1 ? story.pages[nextPageIndex] : null;

    // Crossfade Logic
    const CROSSFADE_DURATION = 0.8;
    let alpha = 1;
    let showNext = false;

    if (nextPage && nextPage.startTime !== undefined) {
      const timeUntilNext = nextPage.startTime - timeInSeconds;
      if (timeUntilNext < CROSSFADE_DURATION && timeUntilNext > 0) {
        alpha = 1 - (timeUntilNext / CROSSFADE_DURATION);
        showNext = true;
      }
    }

    // Draw Background
    fillCanvasBackground(ctx);

    // Helper to draw image cover (with debug logging for first frame)
    const drawImg = (img: HTMLImageElement | null, opacity: number) => {
      const isTestMode = typeof process !== 'undefined' && 
        (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true');
      
      if (!drawImageToCanvas(ctx, img, opacity)) {
        // Debug: Log why image isn't being drawn
        if (!isTestMode && timeInSeconds < 0.1) {
          console.warn(`⚠️  StaticImageRenderer: Cannot draw image: ${img ? `width=${img.width}, height=${img.height}` : 'image is null'}`);
        }
        return;
      }

      // Debug: Log drawing attempt for first frame
      if (!isTestMode && timeInSeconds < 0.1 && img) {
        const { x, y, scaledWidth, scaledHeight } = require('./renderUtils').calculateImageScale(
          img.width,
          img.height
        );
        console.log(`🎨 StaticImageRenderer: Drawing image: ${img.width}x${img.height} at (${x}, ${y}) scaled to ${scaledWidth}x${scaledHeight}, opacity=${opacity}`);
        console.log(`   ctx.drawImage type: ${typeof ctx.drawImage}, is function: ${typeof ctx.drawImage === 'function'}`);
        // Check if drawImage is mocked
        if (typeof (ctx.drawImage as any).mockImplementation === 'function') {
          console.warn('⚠️  WARNING: ctx.drawImage appears to be mocked! Images will not be drawn.');
        }
      }
    };

    // Draw Current Image (Base)
    drawImg(this.currentImage, 1);

    // Draw Next Image (Overlay)
    if (showNext && this.nextImage) {
      drawImg(this.nextImage, alpha);
    }
  }
}

/**
 * Veo video renderer
 * Renders frames from Veo videos
 * Extractors are pre-initialized by VideoResourceCoordinator
 */
export class VeoVideoRenderer implements IRenderer {
  private extractor: VeoVideoFrameExtractor;
  private videoUrl: string;
  private pageStartTime: number;
  private cachedFrame: ExtractedFrame | null = null;
  private cachedFrameTime: number = -1;

  constructor(videoUrl: string, pageStartTime: number, extractor: VeoVideoFrameExtractor) {
    this.videoUrl = videoUrl;
    this.pageStartTime = pageStartTime;
    this.extractor = extractor;
  }

  async render(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    story: Story,
    timeInSeconds: number,
    activePageIndex: number
  ): Promise<void> {

    // Calculate relative time within the video
    const relativeTime = timeInSeconds - this.pageStartTime;
    const videoTime = Math.max(0, relativeTime);

    // Use cached frame if available and close enough
    if (this.cachedFrame && Math.abs(this.cachedFrameTime - videoTime) < 0.1) {
      this.drawFrame(ctx, this.cachedFrame);
      return;
    }

    // Extract frame at current time
    try {
      const frame = await this.extractor.extractFrame({ timestamp: videoTime });
      this.cachedFrame = frame;
      this.cachedFrameTime = videoTime;
      this.drawFrame(ctx, frame);
    } catch (error) {
      console.warn('Failed to extract video frame, using cached frame or fallback:', error);
      if (this.cachedFrame) {
        this.drawFrame(ctx, this.cachedFrame);
      } else {
        // Fallback to black screen
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }
    }
  }

  private drawFrame(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    frame: ExtractedFrame
  ): void {
    // Use shared utility for drawing ImageData to canvas
    drawImageDataToCanvas(ctx, frame.imageData);
  }

  dispose(): void {
    // Note: Extractors are managed by VideoResourceCoordinator
    // Don't dispose here to allow sharing between renderers
    this.cachedFrame = null;
    this.cachedFrameTime = -1;
  }
}

/**
 * Veo transition renderer
 * Renders Veo videos as transitions between static images
 * Extractors are pre-initialized by VideoResourceCoordinator
 */
export class VeoTransitionRenderer implements IRenderer {
  private extractor: VeoVideoFrameExtractor;
  private videoUrl: string;
  private pageStartTime: number;
  private transitionDuration: number;
  private startImage: HTMLImageElement | null;
  private endImage: HTMLImageElement | null;

  constructor(
    videoUrl: string,
    pageStartTime: number,
    transitionDuration: number,
    startImage: HTMLImageElement | null,
    endImage: HTMLImageElement | null,
    extractor: VeoVideoFrameExtractor
  ) {
    this.videoUrl = videoUrl;
    this.pageStartTime = pageStartTime;
    this.transitionDuration = transitionDuration;
    this.startImage = startImage;
    this.endImage = endImage;
    this.extractor = extractor;
  }

  async render(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    story: Story,
    timeInSeconds: number,
    activePageIndex: number
  ): Promise<void> {
    const relativeTime = timeInSeconds - this.pageStartTime;

    // Before transition: show start image
    if (relativeTime < 0) {
      this.drawImage(ctx, this.startImage);
      return;
    }

    // After transition: show end image
    if (relativeTime >= this.transitionDuration) {
      this.drawImage(ctx, this.endImage);
      return;
    }

    // During transition: show Veo video frame

    try {
      const frame = await this.extractor.extractFrame({ timestamp: relativeTime });
      this.drawFrame(ctx, frame);
    } catch (error) {
      console.warn('Failed to extract transition frame, using image crossfade:', error);
      const alpha = relativeTime / this.transitionDuration;
      this.drawImage(ctx, this.startImage, 1 - alpha);
      this.drawImage(ctx, this.endImage, alpha);
    }
  }

  private drawImage(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    img: HTMLImageElement | null,
    opacity: number = 1
  ): void {
    fillCanvasBackground(ctx);
    drawImageToCanvas(ctx, img, opacity);
  }

  private drawFrame(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    frame: ExtractedFrame
  ): void {
    // Use shared utility for drawing ImageData to canvas
    drawImageDataToCanvas(ctx, frame.imageData);
  }

  dispose(): void {
    // Note: Extractors are managed by VideoResourceCoordinator
    // Don't dispose here to allow sharing between renderers
  }
}

/**
 * Renderer factory
 * Creates appropriate renderer based on page configuration
 * Note: Veo video renderers require extractors which should be provided via VideoResourceCoordinator.
 * This factory falls back to static image renderers when Veo videos are present.
 */
export class RendererFactory {
  static createRenderer(
    page: StoryPage,
    timeInSeconds: number,
    currentImage: HTMLImageElement | null,
    nextImage: HTMLImageElement | null,
    nextPage?: StoryPage,
    extractor?: VeoVideoFrameExtractor
  ): IRenderer {
    // Check if page has Veo video
    if (page.videoUrl && page.videoGenerationStatus === 'complete' && extractor) {
      // Check if it's used as a transition
      if (page.useAsTransition && nextPage && nextImage) {
        const pageStartTime = page.startTime || 0;
        const transitionDuration = 8; // Veo videos are typically 8 seconds
        return new VeoTransitionRenderer(
          page.videoUrl,
          pageStartTime,
          transitionDuration,
          currentImage,
          nextImage,
          extractor
        );
      } else {
        // Regular Veo video renderer
        const pageStartTime = page.startTime || 0;
        return new VeoVideoRenderer(page.videoUrl, pageStartTime, extractor);
      }
    }

    // Default to static image renderer (fallback when Veo video present but no extractor)
    return new StaticImageRenderer(currentImage, nextImage);
  }
}
