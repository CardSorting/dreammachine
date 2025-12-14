/**
 * Video Timing Compression Utilities
 * 
 * ULTRA-AGGRESSIVE HIGH-VELOCITY MODE
 * Creates a "rocket of visual abundance" effect:
 * - Compresses story page timings to exactly 30 seconds
 * - Maximum visual density: 0.1s minimum per page (up to 300 pages in 30s!)
 * - Lightning-fast transitions: 0.1s crossfade for instant visual impact
 * - Overlapping transitions for continuous visual flow
 * - Optimized for maximum visuals per second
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
 * Ultra-aggressive: 0.1s for maximum visual density - rocket of visual abundance
 */
const MIN_PAGE_DURATION = 0.1;

/**
 * Compressed crossfade duration for high-velocity transitions
 * Lightning-fast: 0.1s for instant visual impact
 */
export const COMPRESSED_CROSSFADE_DURATION = 0.1; // Ultra-fast transitions for maximum impact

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

  // Ultra-aggressive: Calculate optimal spacing for maximum density
  // Allow pages to overlap slightly during crossfade for continuous flow
  const crossfadeOverlap = COMPRESSED_CROSSFADE_DURATION;
  
  // Calculate time per page with overlap consideration
  // For maximum density, we can have pages start closer together
  const effectivePageDuration = Math.max(
    MIN_PAGE_DURATION,
    (targetDuration - crossfadeOverlap) / pageCount
  );

  // Generate evenly distributed start times with slight overlap for smooth flow
  const timings: number[] = [];
  for (let i = 0; i < pageCount; i++) {
    // Start pages closer together, allowing crossfade overlap
    const startTime = i * effectivePageDuration;
    timings.push(Math.min(startTime, targetDuration - MIN_PAGE_DURATION));
  }

  return timings;
}

/**
 * Compress story using high-velocity distribution
 * Ultra-aggressive redistribution: maximum visual density with overlapping transitions
 * Creates a "rocket of visual abundance" effect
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
  
  // Ensure last page doesn't exceed duration
  const lastTiming = timings[timings.length - 1];
  if (lastTiming >= targetDuration) {
    // Redistribute if we exceeded - pack more tightly
    const adjustedTimings = timings.map((t, i) => 
      (i / (timings.length - 1)) * (targetDuration - MIN_PAGE_DURATION)
    );
    timings.splice(0, timings.length, ...adjustedTimings);
  }
  
  const compressedPages: StoryPage[] = story.pages.map((page, index) => ({
    ...page,
    startTime: Math.min(timings[index] ?? 0, targetDuration - MIN_PAGE_DURATION),
  }));

  return {
    ...story,
    pages: compressedPages,
  };
}
