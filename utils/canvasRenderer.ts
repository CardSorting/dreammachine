
import { Story, StoryPage } from '../types';
import {
  drawImageToCanvas,
  fillCanvasBackground,
} from './renderUtils';
import { findActivePageIndex } from './pageIndexUtils';
import { COMPRESSED_CROSSFADE_DURATION } from '../services/video-export/core/timingCompression';

// Video export uses 9:16 portrait aspect ratio
export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920; // 9:16 aspect ratio
// Use compressed crossfade duration for high-velocity transitions (0.2s instead of 0.8s)
const CROSSFADE_DURATION = COMPRESSED_CROSSFADE_DURATION; // seconds

interface DrawFrameOptions {
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
  story: Story;
  timeInSeconds: number;
  currentImage: HTMLImageElement | null;
  nextImage: HTMLImageElement | null;
}

/**
 * Renders a single frame to the canvas context.
 */
export const drawFrame = async ({ ctx, story, timeInSeconds, currentImage, nextImage }: DrawFrameOptions) => {
  // Find active page using unified utility
  const activePageIndex = findActivePageIndex(story.pages, timeInSeconds);

  const currentPage = story.pages[activePageIndex];
  const nextPageIndex = activePageIndex + 1 < story.pages.length ? activePageIndex + 1 : -1;
  const nextPage = nextPageIndex !== -1 ? story.pages[nextPageIndex] : null;

  // Crossfade Logic (for static images)
  let alpha = 1; // Alpha for next image
  let showNext = false;

  if (nextPage && nextPage.startTime !== undefined) {
      const timeUntilNext = nextPage.startTime - timeInSeconds;
      if (timeUntilNext < CROSSFADE_DURATION && timeUntilNext > 0) {
        alpha = 1 - (timeUntilNext / CROSSFADE_DURATION);
        showNext = true;
      }
  }

  // Render static images
  fillCanvasBackground(ctx);
  
  const isTestMode = typeof process !== 'undefined' && 
    (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true');
  
  const drawImg = (img: HTMLImageElement | null, opacity: number) => {
    if (!drawImageToCanvas(ctx, img, opacity)) {
      // Debug: Log why image isn't being drawn
      if (!isTestMode && timeInSeconds < 0.1) {
        console.warn(`⚠️  Cannot draw image: ${img ? `width=${img.width}, height=${img.height}` : 'image is null'}`);
      }
      return;
    }
    
    // Debug: Log drawing attempt for first frame
    if (!isTestMode && timeInSeconds < 0.1 && img) {
      const { calculateImageScale } = require('./renderUtils');
      const { x, y, scaledWidth, scaledHeight } = calculateImageScale(img.width, img.height);
      console.log(`🎨 Drawing image: ${img.width}x${img.height} at (${x}, ${y}) scaled to ${scaledWidth}x${scaledHeight}, opacity=${opacity}`);
      console.log(`   ctx.drawImage type: ${typeof ctx.drawImage}, is function: ${typeof ctx.drawImage === 'function'}`);
    }
  };
  
  drawImg(currentImage, 1);
  if (showNext && nextImage) {
    drawImg(nextImage, alpha);
  }
};

