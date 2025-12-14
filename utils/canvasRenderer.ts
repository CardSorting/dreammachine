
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
  dreamEase,
  dreamEaseAsymmetric,
  dreamEaseUltra,
  lucidDreamEase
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

  // DREAM-LIKE CROSSFADE with extended transitions to prevent flashing and choppiness
  // Always maintain smooth fade - never instant pop-in/out
  // Enhanced with asymmetric curves for more organic, dream-like flow
  let alpha = 1; // Alpha for next image
  let currentAlpha = 1; // Alpha for current image (for smooth fade-out)
  let showNext = false;
  let transitionProgress = 0; // Track transition progress for effects

  if (nextPage && nextPage.startTime !== undefined) {
      const timeUntilNext = nextPage.startTime - timeInSeconds;
      
      // Extended crossfade window - start transitioning earlier to prevent flashing
      // Use extended look-ahead to ensure smooth fade-in starts well before page start
      // Increased to 1.8x for maximum immersive, lucid dream transitions
      const extendedCrossfadeStart = CROSSFADE_DURATION * 1.8; // Start fade 80% earlier for world-class lucid dream transitions
      
      if (timeUntilNext < extendedCrossfadeStart && timeUntilNext > -CROSSFADE_DURATION) {
        // Calculate progress within extended crossfade window
        // Normalize to the full crossfade duration for smooth progression
        const adjustedTimeUntilNext = Math.max(0, timeUntilNext);
        const normalizedTime = (extendedCrossfadeStart - adjustedTimeUntilNext) / extendedCrossfadeStart;
        const rawProgress = Math.max(0, Math.min(1, normalizedTime));
        transitionProgress = rawProgress;
        
        // Apply lucid dream easing for world-class immersive transitions
        // Use ultimate lucid dream easing for maximum immersion
        const easedProgress = lucidDreamEase(transitionProgress);
        
        // ASYMMETRIC FADE CURVES for organic, lucid dream transitions:
        // - Slower, more contemplative fade-out (lingers longer, more immersive)
        // - Smoother, more flowing fade-in (appears more naturally)
        // This creates a more organic, less mechanical transition with lucid dream quality
        const fadeOutProgress = dreamEaseAsymmetric(transitionProgress, true); // Slower fade-out
        const fadeInProgress = lucidDreamEase(transitionProgress); // Ultimate smooth fade-in
        
        // Ensure smooth fade - never instant, with organic curves
        // Use asymmetric curves for more natural, dream-like flow
        alpha = Math.max(0, Math.min(1, fadeInProgress));
        currentAlpha = Math.max(0, Math.min(1, 1 - fadeOutProgress)); // Slower, more contemplative fade-out
        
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
  
  // LUCID DREAM STATE: Ensure current image never disappears instantly
  // Always maintain at least minimal opacity to prevent flashing and choppiness
  // Increased minimum opacity for smoother, more immersive lucid dream transitions
  // Higher threshold for maximum continuous, flowing appearance
  if (currentAlpha < 0.2 && currentImage && showNext) {
    currentAlpha = 0.2; // Higher minimum fade to prevent instant disappearance, reduce choppiness, create world-class lucid dream flow
  }

  // Render static images
  fillCanvasBackground(ctx);
  
  const isTestMode = typeof process !== 'undefined' && 
    (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true');
  
  // LUCID DREAM DRAWING with advanced visual effects for immersive flow
  // Enhanced with soft focus, subtle zoom, and color temperature shifts
  const drawImg = (img: HTMLImageElement | null, opacity: number, isTransitioning: boolean = false, isFadingOut: boolean = false) => {
    if (!img || !img.width || img.width === 0) {
      return;
    }

    const { x, y, scaledWidth, scaledHeight } = calculateImageScale(img.width, img.height);
    
    // Save context state for lucid dream effects
    ctx.save();
    
    // LUCID DREAM VISUAL EFFECTS during transitions
    let finalX = x;
    let finalY = y;
    let finalWidth = scaledWidth;
    let finalHeight = scaledHeight;
    
    if (isTransitioning && transitionProgress > 0 && transitionProgress < 1) {
      // Calculate effect intensities using ultra-smooth curves
      const auraIntensity = Math.sin(transitionProgress * Math.PI); // 0-1 curve
      const smoothAuraIntensity = lucidDreamEase(auraIntensity); // Apply lucid dream easing
      
      // SOFT FOCUS EFFECT - creates depth-of-field for lucid dream quality
      // Fade-out images get softer focus (more dream-like)
      // Fade-in images start soft and sharpen (more immersive)
      const blurAmount = isFadingOut 
        ? smoothAuraIntensity * 2.5 // Fade-out: increase blur (2.5px max)
        : (1 - smoothAuraIntensity) * 1.5; // Fade-in: decrease blur (1.5px max)
      
      // Apply subtle blur for smooth effect
      if (blurAmount > 0.1) {
        ctx.filter = `blur(${blurAmount}px)`;
      }
      
      // SUBTLE ZOOM EFFECT - creates immersive depth
      // Fade-out: slight zoom out (receding)
      // Fade-in: slight zoom in (approaching)
      const zoomFactor = isFadingOut
        ? 1 - smoothAuraIntensity * 0.03 // 3% zoom out
        : 1 + (1 - smoothAuraIntensity) * 0.02; // 2% zoom in
      
      finalWidth = scaledWidth * zoomFactor;
      finalHeight = scaledHeight * zoomFactor;
      finalX = x + (scaledWidth - finalWidth) / 2;
      finalY = y + (scaledHeight - finalHeight) / 2;
      
      // MULTI-LAYER AURA for enhanced lucid dream quality:
      // Layer 1: Soft screen blend for glowing effect (warm, ethereal)
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = opacity * 0.12 * smoothAuraIntensity; // Refined glow
      ctx.drawImage(img, finalX, finalY, finalWidth, finalHeight);
      
      // Layer 2: Overlay blend for organic color blending (more natural)
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = opacity * 0.06 * smoothAuraIntensity; // Subtle overlay
      ctx.drawImage(img, finalX, finalY, finalWidth, finalHeight);
      
      // Layer 3: Soft lighten blend for extra luminosity (lucid dream brightness)
      ctx.globalCompositeOperation = 'lighten';
      ctx.globalAlpha = opacity * 0.05 * smoothAuraIntensity; // Subtle luminosity
      ctx.drawImage(img, finalX, finalY, finalWidth, finalHeight);
      
      // Layer 4: Color temperature shift (warm to cool during transition)
      ctx.globalCompositeOperation = 'color-dodge';
      ctx.globalAlpha = opacity * 0.03 * smoothAuraIntensity; // Very subtle color shift
      ctx.drawImage(img, finalX, finalY, finalWidth, finalHeight);
      
      // Reset filters and blend mode
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';
    }
    
    // Draw main image with smooth opacity
    ctx.globalAlpha = opacity;
    ctx.drawImage(img, finalX, finalY, finalWidth, finalHeight);
    
    // Restore context
    ctx.restore();
    
    // Debug logging
    if (!isTestMode && timeInSeconds < 0.1 && img) {
      console.log(`✨ Lucid dream drawing: ${img.width}x${img.height} at (${x}, ${y}) scaled to ${scaledWidth}x${scaledHeight}, opacity=${opacity.toFixed(2)}`);
    }
  };
  
  // DREAM-LIKE RENDERING with continuous coverage to prevent flashing and choppiness
  // Always maintain image coverage - never show blank canvas
  const isTransitioning = showNext && transitionProgress > 0 && transitionProgress < 1;
  
  // LUCID DREAM STATE: Always show current image (even if fading) to prevent flashing
  // Enhanced with higher minimum opacity for maximum continuous, immersive flow
  if (currentImage) {
    // Draw current image with lucid dream fade-out
    // Higher minimum opacity ensures no instant disappearance and smoother, more immersive transitions
    const safeCurrentAlpha = isTransitioning ? Math.max(0.2, currentAlpha) : currentAlpha;
    drawImg(currentImage, safeCurrentAlpha, isTransitioning, true); // isFadingOut = true
  }
  
  // LUCID DREAM STATE: Always show next image during transition to prevent gaps
  // Enhanced with higher minimum opacity for smoother, more organic appearance
  if (showNext && nextImage) {
    // Draw next image with lucid dream fade-in and advanced visual effects
    // Higher minimum opacity ensures smooth appearance, eliminates choppiness, creates world-class lucid dream flow
    const safeAlpha = isTransitioning ? Math.max(0.2, alpha) : alpha;
    drawImg(nextImage, safeAlpha, isTransitioning, false); // isFadingOut = false
  } else if (!currentImage && nextImage) {
    // Fallback: if no current image, show next image (prevent blank screen)
    drawImg(nextImage, Math.max(0.5, alpha), false, false);
  }
  
  // DREAM STATE: Ensure we never have a completely blank frame
  // If somehow both images are missing, at least show background
  if (!currentImage && !nextImage) {
    // Background is already filled, but ensure we don't flash
    // This should rarely happen, but prevents visual glitches
  }
};

