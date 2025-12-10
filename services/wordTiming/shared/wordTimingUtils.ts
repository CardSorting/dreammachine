import { WordTiming, StoryPage } from '@/types';
import { AudioTranscriptionResult, PageSegment } from './types';

/**
 * Normalizes word timings relative to a page start time.
 * Filters out timings before the page start and adjusts all times to be relative.
 * 
 * @param wordTimings - Absolute word timings from audio
 * @param pageStartTime - The start time of the page in seconds
 * @returns Normalized word timings relative to page start
 */
export function normalizeWordTimingsForPage(
  wordTimings: WordTiming[],
  pageStartTime: number
): WordTiming[] {
  return wordTimings
    .filter(timing => timing.startTime >= pageStartTime)
    .map(timing => ({
      ...timing,
      startTime: timing.startTime - pageStartTime,
      endTime: timing.endTime - pageStartTime,
    }));
}

/**
 * Splits the full audio transcript and word timings into page-specific segments.
 * This is the single source of truth for splitting transcript by pages.
 * 
 * @param fullTranscription - Full audio transcription result
 * @param pages - Story pages with startTime information
 * @param audioDuration - Total audio duration in seconds
 * @returns Pages with transcript and word timings for each page
 */
export function splitTranscriptByPages(
  fullTranscription: AudioTranscriptionResult,
  pages: Array<{ startTime?: number }>,
  audioDuration: number
): PageSegment[] {
  const pageSegments: PageSegment[] = [];

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const pageStartTime = page.startTime || 0;
    const nextPageStartTime = i + 1 < pages.length 
      ? (pages[i + 1].startTime ?? audioDuration)
      : audioDuration;

    // Filter word timings for this page
    const pageWordTimings = fullTranscription.wordTimings.filter(
      timing => timing.startTime >= pageStartTime && timing.startTime < nextPageStartTime
    );

    // Extract transcript segment for this page
    const pageTranscript = pageWordTimings
      .map(timing => timing.word)
      .join(' ');

    // Normalize timings relative to page start using shared utility
    const normalizedTimings = normalizeWordTimingsForPage(pageWordTimings, pageStartTime);

    pageSegments.push({
      transcript: pageTranscript,
      wordTimings: normalizedTimings
    });
  }

  return pageSegments;
}

/**
 * Validates word timings for consistency
 */
export function validateWordTimings(wordTimings: WordTiming[]): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  for (let i = 0; i < wordTimings.length; i++) {
    const timing = wordTimings[i];
    
    if (timing.startTime < 0) {
      errors.push(`Word ${i} (${timing.word}): startTime cannot be negative`);
    }
    
    if (timing.endTime <= timing.startTime) {
      errors.push(`Word ${i} (${timing.word}): endTime must be greater than startTime`);
    }
    
    if (!timing.word || timing.word.trim().length === 0) {
      errors.push(`Word ${i}: word text cannot be empty`);
    }
  }

  // Check for overlapping or out-of-order timings
  for (let i = 1; i < wordTimings.length; i++) {
    if (wordTimings[i].startTime < wordTimings[i - 1].endTime) {
      errors.push(`Words ${i - 1} and ${i} have overlapping timings`);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Calculates page duration from word timings
 */
export function calculatePageDurationFromTimings(wordTimings: WordTiming[]): number {
  if (wordTimings.length === 0) return 0;
  
  const lastTiming = wordTimings[wordTimings.length - 1];
  return lastTiming.endTime;
}
