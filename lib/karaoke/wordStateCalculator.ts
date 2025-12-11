import { WordTiming } from '@/types';
import { WordState } from './types';

/**
 * Calculates which word is currently being spoken at a given time
 * Handles boundary cases: exact matches, overlapping words, and edge cases
 * 
 * @param wordTimings - Array of word timings (must be sorted by startTime)
 * @param currentTime - Current time relative to page start
 * @returns Index of current word, or -1 if none
 */
export function findCurrentWordIndex(
  wordTimings: WordTiming[],
  currentTime: number
): number {
  // Handle edge cases
  if (!wordTimings || wordTimings.length === 0) {
    return -1;
  }

  // Handle negative time - no current word
  if (currentTime < 0) {
    return -1;
  }

  // Find the first valid word timing
  let firstValidIndex = -1;
  for (let i = 0; i < wordTimings.length; i++) {
    const timing = wordTimings[i];
    if (timing && typeof timing.startTime === 'number' && typeof timing.endTime === 'number') {
      firstValidIndex = i;
      break;
    }
  }

  if (firstValidIndex === -1) {
    return -1; // No valid timings
  }

  // If time is before first word, no current word
  const firstTiming = wordTimings[firstValidIndex];
  if (currentTime < firstTiming.startTime) {
    return -1;
  }

  // Find the last valid word timing
  let lastValidIndex = -1;
  for (let i = wordTimings.length - 1; i >= 0; i--) {
    const timing = wordTimings[i];
    if (timing && typeof timing.startTime === 'number' && typeof timing.endTime === 'number') {
      lastValidIndex = i;
      break;
    }
  }

  // If time is past last word, return last word (keep it highlighted)
  if (lastValidIndex >= 0) {
    const lastTiming = wordTimings[lastValidIndex];
    if (currentTime >= lastTiming.endTime) {
      return lastValidIndex;
    }
  }

  // Search for word that contains currentTime
  // Use inclusive boundaries: [startTime, endTime]
  for (let i = firstValidIndex; i <= lastValidIndex; i++) {
    const timing = wordTimings[i];
    if (!timing || typeof timing.startTime !== 'number' || typeof timing.endTime !== 'number') {
      continue; // Skip invalid timings
    }

    // Check if current time is within this word's timing (inclusive boundaries)
    // Handle exact boundary matches: time == startTime or time == endTime
    if (currentTime >= timing.startTime && currentTime <= timing.endTime) {
      return i;
    }
    
    // If we've passed this word and haven't found a match, continue searching
    // (words might have gaps, so we need to check all)
    if (currentTime < timing.startTime && i > firstValidIndex) {
      // We're between words - check if we should highlight the previous word
      // if we're very close to its end time (within 0.1s)
      const prevTiming = wordTimings[i - 1];
      if (prevTiming && typeof prevTiming.endTime === 'number') {
        const gap = currentTime - prevTiming.endTime;
        if (gap >= 0 && gap < 0.1) {
          // Close to previous word's end, highlight previous word
          return i - 1;
        }
      }
    }
  }

  // If we get here, time is between words or in a gap
  // Find the closest word (prefer the one we just passed)
  for (let i = lastValidIndex; i >= firstValidIndex; i--) {
    const timing = wordTimings[i];
    if (!timing || typeof timing.startTime !== 'number') {
      continue;
    }
    if (currentTime >= timing.startTime) {
      return i; // Return the last word we've reached
    }
  }

  return -1;
}

/**
 * Determines the state of a word at a given time
 * 
 * @param wordIndex - Index of the word
 * @param currentWordIndex - Index of the word currently being spoken
 * @returns Word state
 */
export function getWordState(wordIndex: number, currentWordIndex: number): WordState {
  if (wordIndex < currentWordIndex) {
    return WordState.COMPLETED;
  } else if (wordIndex === currentWordIndex) {
    return WordState.CURRENT;
  } else {
    return WordState.UPCOMING;
  }
}

/**
 * Calculates word states for all words at a given time
 * Validates timing data and handles edge cases
 * 
 * @param wordTimings - Array of word timings
 * @param currentTime - Current time relative to page start
 * @returns Array of word states
 */
export function calculateWordStates(
  wordTimings: WordTiming[],
  currentTime: number
): Array<{ word: string; index: number; state: WordState; timing: WordTiming }> {
  // Validate input
  if (!wordTimings || wordTimings.length === 0) {
    return [];
  }

  // Filter and validate word timings first
  const validTimings = wordTimings
    .map((timing, index) => ({ timing, originalIndex: index }))
    .filter(({ timing }) => {
      if (!timing) return false;
      if (!timing.word || typeof timing.word !== 'string' || timing.word.trim().length === 0) {
        return false;
      }
      if (typeof timing.startTime !== 'number' || typeof timing.endTime !== 'number') {
        return false;
      }
      if (timing.startTime < 0 || timing.endTime <= timing.startTime) {
        return false;
      }
      return true;
    });

  if (validTimings.length === 0) {
    return [];
  }

  // Handle negative time - all words are upcoming
  if (currentTime < 0) {
    return validTimings.map(({ timing, originalIndex }) => ({
      word: timing.word.trim(),
      index: originalIndex,
      state: WordState.UPCOMING,
      timing
    }));
  }

  // Extract just the timings for findCurrentWordIndex
  const timingsOnly = validTimings.map(({ timing }) => timing);
  const currentWordIndex = findCurrentWordIndex(timingsOnly, currentTime);
  
  // Map back to original indices
  return validTimings.map(({ timing, originalIndex }, validIndex) => {
    // Use validIndex for state calculation (since we filtered)
    const state = getWordState(validIndex, currentWordIndex);
    
    return {
      word: timing.word.trim(),
      index: originalIndex,
      state,
      timing
    };
  });
}
