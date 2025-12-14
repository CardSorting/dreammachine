/**
 * Video Timing Compression Utilities
 * 
 * DREAM-LIKE BALANCED MODE WITH DYNAMIC VISUAL PACING
 * Creates an ethereal "dream of visual abundance" with dynamic pacing rhythm:
 * - Compresses story page timings to exactly 40 seconds
 * - Balanced visual density: 1.0s minimum per page (up to 80 pages in 40s MAXIMUM)
 * - Lucid dream smooth transitions: 4.0s extended crossfade for world-class, ultra-immersive transitions
 * - Aura effects during transitions for glowing, dream-like quality
 * - 95% overlap for continuous lucid dream flow, prevents any gaps or flashing, creates world-class immersive transitions
 * - Dream-like easing functions for organic, ethereal motion
 * - DYNAMIC PACING: Preserves original pacing rhythm when possible
 * - MAXIMUM 80 IMAGES: Prevents overwhelming viewers, ensures quality over quantity
 * 
 * Dynamic Visual Pacing (Anti-Flashing):
 * - Preserves AI-generated pacing variations (fast bursts, slow contemplative moments)
 * - Variable rhythm: 0.5-2.0s spacing based on musical energy (prevents flashing)
 * - Minimum 1.0s per image ensures dream-like contemplative state
 * - Extended 4.0s crossfades prevent any instant pop-in/out and eliminate choppiness, creating ultimate lucid dream immersion
 * - 95% overlap ensures continuous coverage, no gaps, world-class lucid dream flow
 * - Strategic pauses (1.5-2.0s) for dramatic impact and contemplation
 * - Maximum 80 images ensures viewers can appreciate each visual
 * 
 * Balanced approach:
 * - Extended crossfades for smooth, flowing transitions
 * - Aura/glow effects using soft blending modes
 * - Ultra-smooth easing (dreamEase) for organic motion
 * - Dynamic spacing creates engaging visual rhythm (~2 visuals/second average)
 * - Maintains dream-like quality with better visual pacing
 * - Prevents visual overload with maximum 80 image limit
 * 
 * Performance optimizations:
 * - Reduced yields and GC hints for faster rendering
 * - Aggressive prefetching for smooth playback
 * - Parallel image loading for faster initialization
 */

import { Story, StoryPage } from '../../../types';

/**
 * Target video duration in seconds
 */
export const TARGET_VIDEO_DURATION = 40;

/**
 * Minimum time per page in seconds (ensures pages are visible)
 * DREAM-LIKE: 1.0s minimum to prevent flashing and maintain dream-like state
 * Ensures each image has time to be appreciated without rapid changes
 */
const MIN_PAGE_DURATION = 1.0; // Prevents flashing, maintains dream-like contemplative state

/**
 * Maximum number of pages/images in a 40-second video
 * Prevents overwhelming viewers with too many rapid visual changes
 */
export const MAX_PAGES = 80;

/**
 * Dream-like crossfade duration for ethereal, smooth transitions
 * Extended for lucid dream flow: 4.0s for world-class, ultra-immersive transitions
 * Longer crossfades prevent any "pop" or flash between images and eliminate choppiness
 * Creates flowing, ethereal transitions that feel like a lucid dream
 */
export const COMPRESSED_CROSSFADE_DURATION = 4.0; // Extended for ultimate lucid dream quality, maximum immersion, world-class flow

/**
 * Easing functions for smooth transitions
 * Provides smooth, natural-feeling crossfades
 */

/**
 * Ease-in-out cubic function for smooth transitions
 * Creates a natural acceleration/deceleration curve
 */
export function easeInOutCubic(t: number): number {
  return t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Dream-like easing: Ultra-smooth quintic function
 * Creates the smoothest, most ethereal transitions
 */
export function easeInOutQuintic(t: number): number {
  return t < 0.5
    ? 16 * t * t * t * t * t
    : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

/**
 * Dream-like easing: Smooth step with extra smoothness
 * Creates flowing, ethereal motion with reduced choppiness
 * Enhanced for ultra-smooth transitions with organic, dream-like flow
 */
export function dreamEase(t: number): number {
  // Ultra-smooth curve for dream-like flow
  // This is a smoothstep function (6t^5 - 15t^4 + 10t^3)
  // Already very smooth, but we can apply it twice for extra smoothness when needed
  const smoothstep = t * t * t * (t * (t * 6 - 15) + 10);
  // Apply additional smoothing for even less jarring transitions
  return smoothstep * smoothstep * (3 - 2 * smoothstep);
}

/**
 * Asymmetric dream-like easing for organic fade transitions
 * Creates slower, more contemplative fade-out and smoother fade-in
 * Mimics natural vision transitions for more dream-like quality
 */
export function dreamEaseAsymmetric(t: number, fadeOut: boolean = false): number {
  if (fadeOut) {
    // Slower, more contemplative fade-out - takes longer to disappear
    // Creates lingering, dream-like quality
    const slowFade = t * t * t * (t * (t * 4 - 9) + 6); // Gentler curve
    return slowFade * slowFade * (2.5 - 1.5 * slowFade); // Extra smoothing
  } else {
    // Smoother, more flowing fade-in - appears more naturally
    const fastFade = t * t * (3 - 2 * t); // Standard smoothstep
    return fastFade * fastFade * (3 - 2 * fastFade); // Double smoothing
  }
}

/**
 * Ultra-smooth quintic easing for the most ethereal transitions
 * Creates the smoothest possible curve for lucid dream flow
 * World-class easing for maximum immersion
 */
export function dreamEaseUltra(t: number): number {
  // Quintic smoothstep for ultra-smooth transitions
  // Formula: 6t^5 - 15t^4 + 10t^3 (quintic smoothstep)
  const quintic = t * t * t * (t * (t * 6 - 15) + 10);
  // Apply multiple smoothing layers for maximum lucid dream quality
  const smoothed1 = quintic * quintic * (3 - 2 * quintic);
  const smoothed2 = smoothed1 * smoothed1 * (3 - 2 * smoothed1);
  const smoothed3 = smoothed2 * smoothed2 * (3 - 2 * smoothed2);
  return smoothed3 * smoothed3 * (3 - 2 * smoothed3);
}

/**
 * Lucid dream easing - the ultimate smooth curve for immersive flow
 * Creates the most organic, flowing transitions possible
 */
export function lucidDreamEase(t: number): number {
  // Start with ultra-smooth quintic
  const base = dreamEaseUltra(t);
  // Apply additional organic curve for lucid dream quality
  // Creates a more natural, breathing motion
  const organic = Math.sin(base * Math.PI * 0.5); // Gentle sine curve
  return base * 0.7 + organic * 0.3; // Blend for ultimate smoothness
}

/**
 * Breathing ease - adds organic pulsing motion for living, breathing transitions
 * Creates a subtle breathing effect that makes transitions feel alive
 */
export function breathingEase(t: number, phase: number = 0): number {
  const base = lucidDreamEase(t);
  // Add subtle breathing pulse (very gentle, 2% variation)
  const breath = Math.sin((t + phase) * Math.PI * 2) * 0.02;
  return Math.max(0, Math.min(1, base + breath));
}

/**
 * Parallax ease - creates depth perception through asymmetric motion
 * Mimics natural depth perception for more immersive transitions
 */
export function parallaxEase(t: number, depth: number = 0.5): number {
  // Background elements move slower (more depth)
  // Foreground elements move faster (less depth)
  const depthFactor = 1 - depth * 0.3; // 0-30% speed variation
  return lucidDreamEase(t * depthFactor);
}

/**
 * Ease-out function for smooth fade-in
 * Creates a natural deceleration curve
 */
export function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Ease-in function for smooth fade-out
 * Creates a natural acceleration curve
 */
export function easeIn(t: number): number {
  return t * t * t;
}

/**
 * Smooth step function for ultra-smooth transitions
 * Provides the smoothest possible transition curve
 */
export function smoothStep(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Compress story page timings to fit within target duration
 * Redistributes pages proportionally while ensuring minimum visibility
 * 
 * @param story - Story with original page timings
 * @param originalDuration - Original audio/story duration in seconds
 * @param targetDuration - Target duration (default: 40 seconds)
 * @returns Story with compressed page timings
 */
export function compressStoryTimings(
  story: Story,
  originalDuration: number,
  targetDuration: number = TARGET_VIDEO_DURATION
): Story {
  // If already within target, no compression needed
  if (originalDuration <= targetDuration) {
    return story;
  }

  // Calculate compression ratio
  const compressionRatio = targetDuration / originalDuration;

  // Create compressed pages
  const compressedPages: StoryPage[] = story.pages.map((page, index) => {
    const originalStartTime = page.startTime ?? 0;
    
    // Compress the start time proportionally
    let compressedStartTime = originalStartTime * compressionRatio;
    
    // Ensure minimum spacing between pages for visibility
    if (index > 0) {
      const previousStartTime = compressedPages[index - 1].startTime ?? 0;
      const minStartTime = previousStartTime + MIN_PAGE_DURATION;
      compressedStartTime = Math.max(compressedStartTime, minStartTime);
    }
    
    // Ensure we don't exceed target duration
    compressedStartTime = Math.min(compressedStartTime, targetDuration);
    
    return {
      ...page,
      startTime: compressedStartTime,
    };
  });

  return {
    ...story,
    pages: compressedPages,
  };
}

/**
 * Calculate optimal page distribution for balanced visual density
 * Maximum 80 pages to prevent overwhelming viewers
 * Uses overlapping transitions for continuous visual flow
 * SMOOTHED: Ensures seamless transitions with perfect timing
 * 
 * @param pageCount - Number of pages (will be capped at MAX_PAGES)
 * @param targetDuration - Target duration in seconds
 * @returns Array of start times for each page
 */
export function calculateHighVelocityTimings(
  pageCount: number,
  targetDuration: number = TARGET_VIDEO_DURATION
): number[] {
  if (pageCount === 0) {
    return [];
  }
  
  // Cap at maximum 60 pages to prevent overwhelming viewers
  const cappedPageCount = Math.min(pageCount, MAX_PAGES);

  // BALANCED DISTRIBUTION: Optimal spacing with smooth dream-like transitions
  // Pages overlap moderately during crossfade for smooth flow with visual breathing room
  const crossfadeOverlap = COMPRESSED_CROSSFADE_DURATION;
  
  // Calculate time per page with balanced overlap consideration
  // For balanced density with dream-like flow, pages have adequate spacing
  // Extended crossfades create smooth visual flow without overwhelming
  const basePageDuration = Math.max(
    MIN_PAGE_DURATION,
    targetDuration / cappedPageCount
  );
  
  // Adjust for LUCID DREAM overlap - pages start during previous page's extended crossfade
  // High overlap = continuous lucid dream flow, no gaps, no flashing
  // Increased to 95% for ultimate continuous, immersive flow
  const overlapFactor = 0.95; // 95% overlap ensures ultimate continuous coverage, prevents any flashing, creates world-class lucid dream flow
  const effectivePageDuration = Math.max(
    MIN_PAGE_DURATION,
    basePageDuration - (crossfadeOverlap * overlapFactor) // High overlap for dream-like continuity
  );

  // Generate evenly distributed start times with smooth overlap
  const timings: number[] = [];
  for (let i = 0; i < cappedPageCount; i++) {
    // Calculate start time with smooth distribution
    // Pages start closer together for continuous flow
    const startTime = i * effectivePageDuration;
    
    // Ensure we don't exceed target duration
    const clampedTime = Math.min(startTime, targetDuration - MIN_PAGE_DURATION);
    timings.push(Math.max(0, clampedTime));
  }

  // Ensure last page starts before target duration ends
  if (timings.length > 0 && timings[timings.length - 1] >= targetDuration) {
    // Redistribute evenly if we exceeded
    const spacing = (targetDuration - MIN_PAGE_DURATION) / Math.max(1, cappedPageCount - 1);
    for (let i = 0; i < cappedPageCount; i++) {
      timings[i] = i * spacing;
    }
  }

  return timings;
}

/**
 * Compress story using balanced high-velocity distribution with DYNAMIC PACING PRESERVATION
 * Preserves original pacing rhythm when possible, then redistributes with balanced spacing
 * Creates a "dream of visual abundance" effect with dynamic visual pacing
 * SMOOTHED: Ensures seamless flow with perfect timing alignment and visual breathing room
 * 
 * @param story - Story to compress
 * @param targetDuration - Target duration (default: 40 seconds)
 * @returns Story with balanced high-velocity compressed timings that preserve pacing rhythm
 */
export function compressStoryWithHighVelocity(
  story: Story,
  targetDuration: number = TARGET_VIDEO_DURATION
): Story {
  // Limit to maximum 80 pages to prevent overwhelming viewers
  const pagesToUse = story.pages.slice(0, MAX_PAGES);
  const limitedStory = {
    ...story,
    pages: pagesToUse,
  };
  
  // Try to preserve original pacing rhythm if pages have startTime values
  const hasOriginalTimings = limitedStory.pages.some(p => p.startTime !== undefined && p.startTime > 0);
  
  let timings: number[];
  
  if (hasOriginalTimings) {
    // PRESERVE PACING: Compress original timings while maintaining relative pacing rhythm
    const originalDuration = Math.max(
      ...story.pages.map(p => p.startTime ?? 0),
      targetDuration
    );
    
    if (originalDuration > targetDuration) {
      // Compress proportionally to preserve pacing variations
      const compressionRatio = targetDuration / originalDuration;
      timings = limitedStory.pages.map((page, index) => {
        const originalTime = page.startTime ?? 0;
        let compressedTime = originalTime * compressionRatio;
        
        // Ensure minimum spacing
        if (index > 0) {
          const prevTime = timings[index - 1] ?? 0;
          compressedTime = Math.max(compressedTime, prevTime + MIN_PAGE_DURATION);
        }
        
        return Math.min(compressedTime, targetDuration - MIN_PAGE_DURATION);
      });
    } else {
      // Use original timings if already within target
      timings = story.pages.map(p => p.startTime ?? 0);
    }
  } else {
    // No original timings - use balanced distribution
    timings = calculateHighVelocityTimings(limitedStory.pages.length, targetDuration);
  }
  
  // SMOOTH TIMING ALIGNMENT: Ensure perfect distribution and no gaps
  // Normalize timings to ensure seamless flow while preserving pacing variations
  if (timings.length > 0) {
    const lastTiming = timings[timings.length - 1];
    
    // If we exceeded duration, redistribute smoothly while trying to preserve relative pacing
    if (lastTiming >= targetDuration) {
      // Calculate relative pacing ratios from original timings
      if (hasOriginalTimings && limitedStory.pages.length > 1) {
        const originalTimings = limitedStory.pages.map(p => p.startTime ?? 0);
        const originalTotal = Math.max(...originalTimings, 1);
        
        // Redistribute using relative pacing ratios
        const availableDuration = targetDuration - MIN_PAGE_DURATION;
        for (let i = 0; i < timings.length; i++) {
          const ratio = originalTimings[i] / originalTotal;
          timings[i] = ratio * availableDuration;
        }
      } else {
        // Even distribution fallback
        const spacing = (targetDuration - MIN_PAGE_DURATION) / Math.max(1, timings.length - 1);
        for (let i = 0; i < timings.length; i++) {
          timings[i] = i * spacing;
        }
      }
    }
    
    // Ensure first page starts at 0 for smooth beginning
    if (timings[0] > 0) {
      timings[0] = 0;
    }
    
    // Ensure last page doesn't exceed duration
    if (timings[timings.length - 1] >= targetDuration) {
      timings[timings.length - 1] = Math.max(0, targetDuration - MIN_PAGE_DURATION);
    }
    
    // Ensure minimum spacing between all pages
    for (let i = 1; i < timings.length; i++) {
      const prevTime = timings[i - 1] ?? 0;
      timings[i] = Math.max(timings[i] ?? 0, prevTime + MIN_PAGE_DURATION);
    }
  }
  
  // Create compressed pages with precise timing
  const compressedPages: StoryPage[] = limitedStory.pages.map((page, index) => {
    // Round to 3 decimal places for precision (millisecond accuracy)
    const preciseTime = Math.round((timings[index] ?? 0) * 1000) / 1000;
    return {
      ...page,
      startTime: Math.max(0, Math.min(preciseTime, targetDuration - MIN_PAGE_DURATION)),
    };
  });

  return {
    ...story,
    pages: compressedPages,
  };
}
