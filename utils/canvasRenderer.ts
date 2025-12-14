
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

  // DREAM-LIKE CROSSFADE with extended transitions to prevent flashing
  // Always maintain smooth fade - never instant pop-in/out
  let alpha = 1; // Alpha for next image
  let currentAlpha = 1; // Alpha for current image (for smooth fade-out)
  let showNext = false;
  let transitionProgress = 0; // Track transition progress for effects

  if (nextPage && nextPage.startTime !== undefined) {
      const timeUntilNext = nextPage.startTime - timeInSeconds;
      
      // Extended crossfade window - start transitioning earlier to prevent flashing
      // Use extended look-ahead to ensure smooth fade-in starts before page start
      const extendedCrossfadeStart = CROSSFADE_DURATION * 1.2; // Start fade 20% earlier
      
      if (timeUntilNext < extendedCrossfadeStart && timeUntilNext > -CROSSFADE_DURATION) {
        // Calculate progress within extended crossfade window
        const adjustedTimeUntilNext = Math.max(0, timeUntilNext);
        const rawProgress = 1 - (adjustedTimeUntilNext / CROSSFADE_DURATION);
        transitionProgress = Math.max(0, Math.min(1, rawProgress));
        
        // Apply dream-like easing for ultra-smooth, ethereal transitions
        // Dream ease creates flowing, organic motion - prevents any jarring changes
        const easedProgress = dreamEase(transitionProgress);
        
        // Ensure smooth fade - never instant
        alpha = Math.max(0, Math.min(1, easedProgress));
        currentAlpha = Math.max(0, Math.min(1, 1 - easedProgress)); // Smooth fade-out of current image
        
        // Always show next image during transition to prevent gaps
        showNext = true;
      } else if (timeUntilNext <= -CROSSFADE_DURATION) {
        // Page has fully transitioned - ensure smooth completion
        alpha = 1;
        currentAlpha = 0;
        showNext = false;
        transitionProgress = 1;
      }
  }
  
  // DREAM-LIKE STATE: Ensure current image never disappears instantly
  // Always maintain at least minimal opacity to prevent flashing
  if (currentAlpha < 0.05 && currentImage) {
    currentAlpha = 0.05; // Minimum fade to prevent instant disappearance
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
  
  // DREAM-LIKE RENDERING with continuous coverage to prevent flashing
  // Always maintain image coverage - never show blank canvas
  const isTransitioning = showNext && transitionProgress > 0 && transitionProgress < 1;
  
  // DREAM STATE: Always show current image (even if fading) to prevent flashing
  if (currentImage) {
    // Draw current image with dream-like fade-out
    // Minimum opacity ensures no instant disappearance
    const safeCurrentAlpha = Math.max(0.05, currentAlpha);
    drawImg(currentImage, safeCurrentAlpha, isTransitioning);
  }
  
  // DREAM STATE: Always show next image during transition to prevent gaps
  if (showNext && nextImage) {
    // Draw next image with dream-like fade-in and aura effect
    // Minimum opacity ensures smooth appearance
    const safeAlpha = Math.max(0.05, alpha);
    drawImg(nextImage, safeAlpha, isTransitioning);
  } else if (!currentImage && nextImage) {
    // Fallback: if no current image, show next image (prevent blank screen)
    drawImg(nextImage, Math.max(0.5, alpha), false);
  }
  
  // DREAM STATE: Ensure we never have a completely blank frame
  // If somehow both images are missing, at least show background
  if (!currentImage && !nextImage) {
    // Background is already filled, but ensure we don't flash
    // This should rarely happen, but prevents visual glitches
  }
};

