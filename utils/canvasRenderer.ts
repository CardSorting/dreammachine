
import { Story, StoryPage } from '../types';
import {
  drawImageToCanvas,
  fillCanvasBackground,
  calculateImageScale,
} from './renderUtils';
import { findActivePageIndex } from './pageIndexUtils';
import { 
  COMPRESSED_CROSSFADE_DURATION,
  easeInOutCubic,
  dreamEase
} from '../services/video-export/core/timingCompression';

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

  // DREAM-LIKE CROSSFADE with ethereal easing and extended transitions
  let alpha = 1; // Alpha for next image
  let currentAlpha = 1; // Alpha for current image (for smooth fade-out)
  let showNext = false;
  let transitionProgress = 0; // Track transition progress for effects

  if (nextPage && nextPage.startTime !== undefined) {
      const timeUntilNext = nextPage.startTime - timeInSeconds;
      if (timeUntilNext < CROSSFADE_DURATION && timeUntilNext > 0) {
        // Calculate raw progress (0 to 1)
        const rawProgress = 1 - (timeUntilNext / CROSSFADE_DURATION);
        transitionProgress = rawProgress;
        
        // Apply dream-like easing for ultra-smooth, ethereal transitions
        // Dream ease creates flowing, organic motion
        const easedProgress = dreamEase(rawProgress);
        
        alpha = easedProgress;
        currentAlpha = 1 - easedProgress; // Smooth fade-out of current image
        showNext = true;
      } else if (timeUntilNext <= 0) {
        // Page has transitioned - ensure full opacity
        alpha = 1;
        currentAlpha = 0;
        showNext = false;
        transitionProgress = 1;
      }
  }

  // Render static images
  fillCanvasBackground(ctx);
  
  const isTestMode = typeof process !== 'undefined' && 
    (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true');
  
  // DREAM-LIKE DRAWING with aura effects during transitions
  const drawImg = (img: HTMLImageElement | null, opacity: number, isTransitioning: boolean = false) => {
    if (!img || !img.width || img.width === 0) {
      return;
    }

    const { x, y, scaledWidth, scaledHeight } = calculateImageScale(img.width, img.height);
    
    // Save context state for dream-like effects
    ctx.save();
    
    // Apply dream-like aura effects during transitions
    if (isTransitioning && transitionProgress > 0 && transitionProgress < 1) {
      // Create ethereal aura effect using soft blending
      // Aura intensity peaks at mid-transition for dream-like glow
      const auraIntensity = Math.sin(transitionProgress * Math.PI); // 0-1 curve
      
      // Draw aura layer with soft screen blend for glowing effect
      ctx.globalCompositeOperation = 'screen'; // Soft, glowing blend mode
      ctx.globalAlpha = opacity * 0.25 * auraIntensity; // Subtle aura that peaks mid-transition
      ctx.drawImage(img, x, y, scaledWidth, scaledHeight);
      
      // Add second aura layer with lighter blend for extra glow
      ctx.globalCompositeOperation = 'lighten'; // Additional glow layer
      ctx.globalAlpha = opacity * 0.15 * auraIntensity;
      ctx.drawImage(img, x, y, scaledWidth, scaledHeight);
      
      // Reset for main image
      ctx.globalCompositeOperation = 'source-over';
    }
    
    // Draw main image with smooth opacity
    ctx.globalAlpha = opacity;
    ctx.drawImage(img, x, y, scaledWidth, scaledHeight);
    
    // Restore context
    ctx.restore();
    
    // Debug logging
    if (!isTestMode && timeInSeconds < 0.1 && img) {
      console.log(`✨ Dream-like drawing: ${img.width}x${img.height} at (${x}, ${y}) scaled to ${scaledWidth}x${scaledHeight}, opacity=${opacity.toFixed(2)}`);
    }
  };
  
  // DREAM-LIKE RENDERING with ethereal transitions and aura effects
  // Current image fades out with dream-like smoothness while next image fades in with aura
  const isTransitioning = showNext && transitionProgress > 0 && transitionProgress < 1;
  
  if (currentImage) {
    // Draw current image with dream-like fade-out
    drawImg(currentImage, currentAlpha, isTransitioning);
  }
  
  if (showNext && nextImage) {
    // Draw next image with dream-like fade-in and aura effect
    drawImg(nextImage, alpha, isTransitioning);
  } else if (!currentImage && nextImage) {
    // Fallback: if no current image, show next image
    drawImg(nextImage, alpha, false);
  }
};

