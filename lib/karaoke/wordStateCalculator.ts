import { WordTiming } from '@/types';
import { WordState } from './types';

/**
 * Calculates which word is currently being spoken at a given time
 * 
 * @param wordTimings - Array of word timings
 * @param currentTime - Current time relative to page start
 * @returns Index of current word, or -1 if none
 */
export function findCurrentWordIndex(
  wordTimings: WordTiming[],
  currentTime: number
): number {
  for (let i = 0; i < wordTimings.length; i++) {
    const timing = wordTimings[i];
    if (currentTime >= timing.startTime && currentTime <= timing.endTime) {
      return i;
    } else if (currentTime < timing.startTime) {
      break;
    }
  }

  // If we're past all words, mark the last one as current
  if (wordTimings.length > 0) {
    const lastTiming = wordTimings[wordTimings.length - 1];
    if (currentTime >= lastTiming.endTime) {
      return wordTimings.length - 1;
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
 * 
 * @param wordTimings - Array of word timings
 * @param currentTime - Current time relative to page start
 * @returns Array of word states
 */
export function calculateWordStates(
  wordTimings: WordTiming[],
  currentTime: number
): Array<{ word: string; index: number; state: WordState; timing: WordTiming }> {
  const currentWordIndex = findCurrentWordIndex(wordTimings, currentTime);
  
  return wordTimings.map((timing, index) => ({
    word: timing.word,
    index,
    state: getWordState(index, currentWordIndex),
    timing
  }));
}
