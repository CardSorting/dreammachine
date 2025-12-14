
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
  lucidDreamEase,
  breathingEase,
  parallaxEase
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
      // Increased to 2.0x for ultimate immersive, lucid dream transitions
      const extendedCrossfadeStart = CROSSFADE_DURATION * 2.0; // Start fade 100% earlier for world-class lucid dream transitions
      
      if (timeUntilNext < extendedCrossfadeStart && timeUntilNext > -CROSSFADE_DURATION) {
        // Calculate progress within extended crossfade window
        // Normalize to the full crossfade duration for smooth progression
        const adjustedTimeUntilNext = Math.max(0, timeUntilNext);
        const normalizedTime = (extendedCrossfadeStart - adjustedTimeUntilNext) / extendedCrossfadeStart;
        const rawProgress = Math.max(0, Math.min(1, normalizedTime));
        transitionProgress = rawProgress;
        
        // Apply lucid dream easing with breathing effect for world-class immersive transitions
        // Use ultimate lucid dream easing with organic breathing motion for maximum immersion
        const timePhase = timeInSeconds * 0.5; // Slow breathing phase
        const easedProgress = breathingEase(transitionProgress, timePhase);
        
        // ASYMMETRIC FADE CURVES with parallax depth for organic, lucid dream transitions:
        // - Slower, more contemplative fade-out with depth (lingers longer, more immersive)
        // - Smoother, more flowing fade-in with depth (appears more naturally)
        // Parallax creates depth perception for more immersive transitions
        const fadeOutProgress = parallaxEase(transitionProgress, 0.7); // Slower fade-out with depth
        const fadeInProgress = parallaxEase(transitionProgress, 0.3); // Smoother fade-in with less depth
        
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
  if (currentAlpha < 0.25 && currentImage && showNext) {
    currentAlpha = 0.25; // Higher minimum fade to prevent instant disappearance, reduce choppiness, create world-class lucid dream flow
  }

  // Render static images
  fillCanvasBackground(ctx);
  
  const isTestMode = typeof process !== 'undefined' && 
    (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true');
  
  // LUCID DREAM DRAWING with advanced visual effects for immersive flow
  // Enhanced with soft focus, subtle zoom, color temperature shifts, motion trails, and parallax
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
    let rotation = 0;
    
    if (isTransitioning && transitionProgress > 0 && transitionProgress < 1) {
      // Calculate effect intensities using ultra-smooth curves with breathing
      const timePhase = timeInSeconds * 0.5;
      const auraIntensity = Math.sin(transitionProgress * Math.PI); // 0-1 curve
      const smoothAuraIntensity = breathingEase(auraIntensity, timePhase); // Apply breathing ease
      
      // ENHANCED SOFT FOCUS EFFECT - creates sophisticated depth-of-field
      // Fade-out images get softer focus (more dream-like)
      // Fade-in images start soft and sharpen (more immersive)
      const blurAmount = isFadingOut 
        ? smoothAuraIntensity * 3.5 // Fade-out: increase blur (3.5px max for more depth)
        : (1 - smoothAuraIntensity) * 2.0; // Fade-in: decrease blur (2.0px max)
      
      // Apply subtle blur for smooth effect
      if (blurAmount > 0.1) {
        ctx.filter = `blur(${blurAmount}px)`;
      }
      
      // ENHANCED ZOOM EFFECT with parallax - creates immersive depth
      // Fade-out: slight zoom out with parallax (receding into depth)
      // Fade-in: slight zoom in with parallax (approaching from depth)
      const parallaxDepth = isFadingOut ? 0.7 : 0.3;
      const parallaxZoom = parallaxEase(transitionProgress, parallaxDepth);
      const baseZoom = isFadingOut
        ? 1 - smoothAuraIntensity * 0.04 // 4% zoom out (increased)
        : 1 + (1 - smoothAuraIntensity) * 0.03; // 3% zoom in (increased)
      
      const zoomFactor = baseZoom * (0.98 + parallaxZoom * 0.04); // Parallax variation
      
      // SUBTLE ROTATION - adds organic, living motion
      const rotationAmount = isFadingOut
        ? smoothAuraIntensity * 0.5 // Slight rotation as it fades (0.5 degrees max)
        : (1 - smoothAuraIntensity) * 0.3; // Slight rotation as it appears (0.3 degrees max)
      rotation = Math.sin(transitionProgress * Math.PI * 2) * rotationAmount;
      
      finalWidth = scaledWidth * zoomFactor;
      finalHeight = scaledHeight * zoomFactor;
      finalX = x + (scaledWidth - finalWidth) / 2;
      finalY = y + (scaledHeight - finalHeight) / 2;
      
      // MOTION TRAILS/GHOSTING - creates dream-like persistence
      // Draw multiple semi-transparent copies for motion blur effect
      const trailCount = 3;
      for (let i = trailCount; i > 0; i--) {
        const trailOpacity = opacity * 0.15 * (i / trailCount) * smoothAuraIntensity;
        const trailOffset = i * 2; // 2px offset per trail
        const trailX = finalX + (isFadingOut ? -trailOffset : trailOffset);
        const trailY = finalY;
        
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = trailOpacity;
        ctx.drawImage(img, trailX, trailY, finalWidth, finalHeight);
      }
      
      // MULTI-LAYER AURA for enhanced lucid dream quality:
      // Layer 1: Soft screen blend for glowing effect (warm, ethereal)
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = opacity * 0.15 * smoothAuraIntensity; // Enhanced glow
      ctx.drawImage(img, finalX, finalY, finalWidth, finalHeight);
      
      // Layer 2: Overlay blend for organic color blending (more natural)
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = opacity * 0.08 * smoothAuraIntensity; // Enhanced overlay
      ctx.drawImage(img, finalX, finalY, finalWidth, finalHeight);
      
      // Layer 3: Soft lighten blend for extra luminosity (lucid dream brightness)
      ctx.globalCompositeOperation = 'lighten';
      ctx.globalAlpha = opacity * 0.06 * smoothAuraIntensity; // Enhanced luminosity
      ctx.drawImage(img, finalX, finalY, finalWidth, finalHeight);
      
      // Layer 4: Color temperature shift (warm to cool during transition)
      ctx.globalCompositeOperation = 'color-dodge';
      ctx.globalAlpha = opacity * 0.04 * smoothAuraIntensity; // Enhanced color shift
      ctx.drawImage(img, finalX, finalY, finalWidth, finalHeight);
      
      // Layer 5: Soft light for additional depth
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = opacity * 0.03 * smoothAuraIntensity; // Subtle depth
      ctx.drawImage(img, finalX, finalY, finalWidth, finalHeight);
      
      // Reset filters and blend mode
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';
    }
    
    // Apply rotation if transitioning
    if (isTransitioning && rotation !== 0) {
      ctx.translate(x + scaledWidth / 2, y + scaledHeight / 2);
      ctx.rotate(rotation * Math.PI / 180);
      ctx.translate(-(x + scaledWidth / 2), -(y + scaledHeight / 2));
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
    const safeCurrentAlpha = isTransitioning ? Math.max(0.25, currentAlpha) : currentAlpha;
    drawImg(currentImage, safeCurrentAlpha, isTransitioning, true); // isFadingOut = true
  }
  
  // LUCID DREAM STATE: Always show next image during transition to prevent gaps
  // Enhanced with higher minimum opacity for smoother, more organic appearance
  if (showNext && nextImage) {
    // Draw next image with lucid dream fade-in and advanced visual effects
    // Higher minimum opacity ensures smooth appearance, eliminates choppiness, creates world-class lucid dream flow
    const safeAlpha = isTransitioning ? Math.max(0.25, alpha) : alpha;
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

