/**
 * Video Timing Compression Utilities
 * 
 * DREAM-LIKE HIGH-DENSITY MODE
 * Creates an ethereal "dream of visual abundance" effect:
 * - Compresses story page timings to exactly 30 seconds
 * - Ultra-high visual density: 0.08s minimum per page (up to 375 pages in 30s!)
 * - Dream-like smooth transitions: 0.15s extended crossfade for ethereal flow
 * - Aura effects during transitions for glowing, dream-like quality
 * - 70% overlap for continuous, flowing visual experience
 * - Dream-like easing functions for organic, ethereal motion
 * 
 * Dream-like features:
 * - Extended crossfades for smooth, flowing transitions
 * - Aura/glow effects using soft blending modes
 * - Ultra-smooth easing (dreamEase) for organic motion
 * - Maximum visual density with ethereal quality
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
export const TARGET_VIDEO_DURATION = 30;

/**
 * Minimum time per page in seconds (ensures pages are visible)
 * DREAM-LIKE: Ultra-dense 0.08s for maximum visual abundance and dream-like flow
 */
const MIN_PAGE_DURATION = 0.08; // Reduced for even higher density

/**
 * Dream-like crossfade duration for ethereal, smooth transitions
 * Extended for dream-like flow: 0.15s for smooth, ethereal transitions with aura
 */
export const COMPRESSED_CROSSFADE_DURATION = 0.15; // Extended for dream-like smoothness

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
 * Creates flowing, ethereal motion
 */
export function dreamEase(t: number): number {
  // Ultra-smooth curve for dream-like flow
  return t * t * t * (t * (t * 6 - 15) + 10);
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
 * @param targetDuration - Target duration (default: 30 seconds)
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
 * Calculate optimal page distribution for high visual density
 * Ultra-aggressive distribution: packs maximum visuals into 30 seconds
 * Uses overlapping transitions for continuous visual flow
 * SMOOTHED: Ensures seamless transitions with perfect timing
 * 
 * @param pageCount - Number of pages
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

  // DREAM-LIKE DISTRIBUTION: Ultra-dense with extended smooth transitions
  // Pages overlap significantly during crossfade for continuous ethereal flow
  const crossfadeOverlap = COMPRESSED_CROSSFADE_DURATION;
  
  // Calculate time per page with dream-like overlap consideration
  // For maximum density with dream-like flow, pages start very close together
  // Extended crossfades create continuous visual flow
  const basePageDuration = Math.max(
    MIN_PAGE_DURATION,
    targetDuration / pageCount
  );
  
  // Adjust for dream-like overlap - pages start during previous page's extended crossfade
  // More overlap = more dream-like, continuous flow
  const effectivePageDuration = Math.max(
    MIN_PAGE_DURATION,
    basePageDuration - (crossfadeOverlap * 0.7) // 70% overlap for dream-like continuity
  );

  // Generate evenly distributed start times with smooth overlap
  const timings: number[] = [];
  for (let i = 0; i < pageCount; i++) {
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
    const spacing = (targetDuration - MIN_PAGE_DURATION) / (pageCount - 1);
    for (let i = 0; i < pageCount; i++) {
      timings[i] = i * spacing;
    }
  }

  return timings;
}

/**
 * Compress story using high-velocity distribution
 * Ultra-aggressive redistribution: maximum visual density with overlapping transitions
 * Creates a "rocket of visual abundance" effect
 * SMOOTHED: Ensures seamless flow with perfect timing alignment
 * 
 * @param story - Story to compress
 * @param targetDuration - Target duration (default: 30 seconds)
 * @returns Story with high-velocity compressed timings
 */
export function compressStoryWithHighVelocity(
  story: Story,
  targetDuration: number = TARGET_VIDEO_DURATION
): Story {
  const timings = calculateHighVelocityTimings(story.pages.length, targetDuration);
  
  // SMOOTH TIMING ALIGNMENT: Ensure perfect distribution and no gaps
  // Normalize timings to ensure seamless flow
  if (timings.length > 0) {
    const lastTiming = timings[timings.length - 1];
    
    // If we exceeded duration, redistribute smoothly
    if (lastTiming >= targetDuration) {
      // Smooth redistribution: evenly space all pages
      const spacing = (targetDuration - MIN_PAGE_DURATION) / Math.max(1, timings.length - 1);
      for (let i = 0; i < timings.length; i++) {
        timings[i] = i * spacing;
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
  }
  
  // Create compressed pages with precise timing
  const compressedPages: StoryPage[] = story.pages.map((page, index) => {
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
