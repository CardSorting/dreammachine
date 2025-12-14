/**
 * Video Timing Compression Utilities
 * 
 * DREAM-LIKE BALANCED MODE WITH DYNAMIC VISUAL PACING
 * Creates an ethereal "dream of visual abundance" with dynamic pacing rhythm:
 * - Compresses story page timings to exactly 30 seconds
 * - Balanced visual density: 0.25s minimum per page (up to 120 pages in 30s)
 * - Dream-like smooth transitions: 0.15s extended crossfade for ethereal flow
 * - Aura effects during transitions for glowing, dream-like quality
 * - 40% overlap for smooth, flowing transitions with visual breathing room
 * - Dream-like easing functions for organic, ethereal motion
 * - DYNAMIC PACING: Preserves original pacing rhythm when possible
 * 
 * Dynamic Visual Pacing:
 * - Preserves AI-generated pacing variations (fast bursts, slow contemplative moments)
 * - Variable rhythm: 0.15-0.6s spacing based on musical energy
 * - Pacing acceleration/deceleration creates engaging visual flow
 * - Syncopated timing matches musical rhythm
 * - Strategic pauses for dramatic impact
 * 
 * Balanced approach:
 * - Extended crossfades for smooth, flowing transitions
 * - Aura/glow effects using soft blending modes
 * - Ultra-smooth easing (dreamEase) for organic motion
 * - Dynamic spacing creates engaging visual rhythm
 * - Maintains dream-like quality with better visual pacing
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
 * BALANCED: 0.25s for better visual breathing room while maintaining dream-like flow
 */
const MIN_PAGE_DURATION = 0.25; // Balanced spacing for visual appreciation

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

  // BALANCED DISTRIBUTION: Optimal spacing with smooth dream-like transitions
  // Pages overlap moderately during crossfade for smooth flow with visual breathing room
  const crossfadeOverlap = COMPRESSED_CROSSFADE_DURATION;
  
  // Calculate time per page with balanced overlap consideration
  // For balanced density with dream-like flow, pages have adequate spacing
  // Extended crossfades create smooth visual flow without overwhelming
  const basePageDuration = Math.max(
    MIN_PAGE_DURATION,
    targetDuration / pageCount
  );
  
  // Adjust for balanced overlap - pages start during previous page's crossfade
  // Moderate overlap = smooth flow with visual breathing room
  const overlapFactor = 0.4; // 40% overlap for balanced, smooth transitions
  const effectivePageDuration = Math.max(
    MIN_PAGE_DURATION,
    basePageDuration - (crossfadeOverlap * overlapFactor) // Balanced overlap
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
 * Compress story using balanced high-velocity distribution with DYNAMIC PACING PRESERVATION
 * Preserves original pacing rhythm when possible, then redistributes with balanced spacing
 * Creates a "dream of visual abundance" effect with dynamic visual pacing
 * SMOOTHED: Ensures seamless flow with perfect timing alignment and visual breathing room
 * 
 * @param story - Story to compress
 * @param targetDuration - Target duration (default: 30 seconds)
 * @returns Story with balanced high-velocity compressed timings that preserve pacing rhythm
 */
export function compressStoryWithHighVelocity(
  story: Story,
  targetDuration: number = TARGET_VIDEO_DURATION
): Story {
  // Try to preserve original pacing rhythm if pages have startTime values
  const hasOriginalTimings = story.pages.some(p => p.startTime !== undefined && p.startTime > 0);
  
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
      timings = story.pages.map((page, index) => {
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
    timings = calculateHighVelocityTimings(story.pages.length, targetDuration);
  }
  
  // SMOOTH TIMING ALIGNMENT: Ensure perfect distribution and no gaps
  // Normalize timings to ensure seamless flow while preserving pacing variations
  if (timings.length > 0) {
    const lastTiming = timings[timings.length - 1];
    
    // If we exceeded duration, redistribute smoothly while trying to preserve relative pacing
    if (lastTiming >= targetDuration) {
      // Calculate relative pacing ratios from original timings
      if (hasOriginalTimings && story.pages.length > 1) {
        const originalTimings = story.pages.map(p => p.startTime ?? 0);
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
