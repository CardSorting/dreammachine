'use client';

import { WordTiming, StoryPage } from '@/types';
import { normalizeWordTimingsForPage, calculatePageDurationFromTimings } from '../shared/wordTimingUtils';

/**
 * Client-side word timing utilities
 * These functions can be safely used in client components and browser contexts
 */

/**
 * Estimates word-level timings for a page's narration text.
 * This is a fallback method that distributes words evenly across the page duration.
 * For more accurate timings, use server-side audio extraction.
 * 
 * @param page - The story page with narration text
 * @param pageDuration - Duration of this page in seconds (from next page startTime or audio end)
 * @returns Array of word timings
 */
export function estimateWordTimings(page: StoryPage, pageDuration: number): WordTiming[] {
  if (!page.narration || pageDuration <= 0) {
    return [];
  }

  const words = page.narration.trim().split(/\s+/).filter(w => w.length > 0);
  if (words.length === 0) {
    return [];
  }

  // Distribute words evenly across the duration
  // Add small pauses between words (10% of total time for pauses)
  const pauseTime = pageDuration * 0.1;
  const speakingTime = pageDuration - pauseTime;
  const timePerWord = speakingTime / words.length;
  const pauseBetweenWords = pauseTime / (words.length - 1 || 1);

  const timings: WordTiming[] = [];
  let currentTime = 0;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const startTime = currentTime;
    // Word duration is proportional to its length (longer words take more time)
    const wordDuration = Math.max(0.2, Math.min(1.0, (word.length / 10) * timePerWord));
    const endTime = startTime + wordDuration;

    timings.push({
      word,
      startTime,
      endTime,
      confidence: 0.5 // Low confidence for estimated timings
    });

    currentTime = endTime + pauseBetweenWords;
  }

  // Normalize to fit within pageDuration
  if (timings.length > 0 && currentTime > pageDuration) {
    const scale = pageDuration / currentTime;
    timings.forEach(timing => {
      timing.startTime *= scale;
      timing.endTime *= scale;
    });
  }

  return timings;
}

/**
 * Gets word timings for a page, using cached data if available or estimating if not.
 * Client-side utility that never calls server functions.
 * 
 * @param page - The story page
 * @param nextPageStartTime - Start time of next page (or audio duration if last page)
 * @returns Word timings for the page
 */
export function getWordTimingsForPage(
  page: StoryPage,
  nextPageStartTime?: number
): WordTiming[] {
  // If word timings already exist, use them
  if (page.wordTimings && page.wordTimings.length > 0) {
    return page.wordTimings;
  }

  // Otherwise, estimate based on page duration
  const pageStartTime = page.startTime || 0;
  const pageEndTime = nextPageStartTime ?? (pageStartTime + 5); // Default 5 seconds if unknown
  const pageDuration = Math.max(0.1, pageEndTime - pageStartTime);

  return estimateWordTimings(page, pageDuration);
}

/**
 * Normalizes word timings for a page (client-side version)
 * Re-exports shared utility for client convenience
 */
export { normalizeWordTimingsForPage, calculatePageDurationFromTimings };
