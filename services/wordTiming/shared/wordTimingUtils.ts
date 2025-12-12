import { WordTiming, StoryPage } from '@/types';
import { AudioTranscriptionResult, PageSegment } from './types';
import { validateWordTimingArray } from './validation';
import { logger, logHelpers } from './logger';

/**
 * Normalizes word timings relative to a page start time.
 * Handles words that start before the page but end during the page.
 * Adjusts all times to be relative to page start, clamping negative start times to 0.
 * 
 * @param wordTimings - Absolute word timings from audio
 * @param pageStartTime - The start time of the page in seconds
 * @returns Normalized word timings relative to page start
 */
export function normalizeWordTimingsForPage(
  wordTimings: WordTiming[],
  pageStartTime: number
): WordTiming[] {
  if (!wordTimings || wordTimings.length === 0) {
    return [];
  }

  return wordTimings
    .map(timing => {
      // Calculate relative times
      const relativeStart = timing.startTime - pageStartTime;
      const relativeEnd = timing.endTime - pageStartTime;
      
      // Clamp start time to 0 if word starts before page
      // This handles words that span page boundaries
      const clampedStart = Math.max(0, relativeStart);
      
      // Ensure end time is valid (must be > start time)
      const clampedEnd = Math.max(clampedStart + 0.01, relativeEnd); // Minimum 10ms duration
      
      return {
        ...timing,
        startTime: clampedStart,
        endTime: clampedEnd,
      };
    })
    .filter(timing => {
      // Keep words that have any overlap with the page
      // (endTime > 0 means the word extends into or is within the page)
      return timing.endTime > 0;
    })
    .sort((a, b) => a.startTime - b.startTime); // Ensure sorted order
}

/**
 * Splits the full audio transcript and word timings into page-specific segments.
 * This is the single source of truth for splitting transcript by pages.
 * 
 * Handles edge cases:
 * - Words that span page boundaries (included in both pages if they overlap)
 * - Words that start before page but end during page
 * - Ensures no words are lost during splitting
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

  if (!fullTranscription || !fullTranscription.wordTimings || fullTranscription.wordTimings.length === 0) {
    // Return empty segments for all pages if no word timings
    logger.warn('No word timings to split. Returning empty segments for all pages.');
    return pages.map(() => ({
      transcript: '',
      wordTimings: []
    }));
  }

  // Track which words have been assigned to avoid duplicates (though we allow overlaps)
  const assignedWordIndices = new Set<number>();

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const pageStartTime = page.startTime ?? 0;
    const nextPageStartTime = i + 1 < pages.length 
      ? (pages[i + 1].startTime ?? audioDuration)
      : audioDuration;

    // Filter word timings for this page
    // Include words that:
    // 1. Start within the page boundaries, OR
    // 2. End within the page boundaries (span from previous page), OR
    // 3. Span across the entire page (start before and end after)
    const pageWordTimings = fullTranscription.wordTimings
      .map((timing, index) => ({ timing, originalIndex: index }))
      .filter(({ timing }) => {
        // Word overlaps with page if:
        // - Word starts before page ends AND word ends after page starts
        const wordOverlapsPage = timing.startTime < nextPageStartTime && timing.endTime > pageStartTime;
        return wordOverlapsPage;
      })
      .map(({ timing }) => timing);

    // Extract transcript segment for this page
    // Generate from Deepgram's word timings - this ensures we use the actual transcribed words
    // Deepgram's word timings contain the exact words spoken, which is what we need for karaoke
    // The full transcript may have punctuation/capitalization, but for karaoke we need word-level accuracy
    const pageTranscript = pageWordTimings
      .map(timing => timing.word)
      .filter(word => word && word.trim().length > 0)
      .join(' ');
    
    // Validate that the generated transcript is reasonable
    // If we have the full transcript, we can optionally validate consistency
    if (fullTranscription.transcript && fullTranscription.transcript.trim().length > 0 && pageTranscript.length > 0) {
      const fullTranscriptWords = fullTranscription.transcript.toLowerCase().split(/\s+/).filter(w => w.length > 0);
      const pageTranscriptWords = pageTranscript.toLowerCase().split(/\s+/).filter(w => w.length > 0);
      
      // Warn if word count differs significantly from expected proportion
      // This helps detect potential splitting issues
      if (pageTranscriptWords.length > 0 && fullTranscriptWords.length > 0 && audioDuration > 0) {
        const pageDuration = nextPageStartTime - pageStartTime;
        const pageProportion = pageDuration / audioDuration;
        const expectedWordsInPage = Math.ceil(fullTranscriptWords.length * pageProportion);
        const wordCountDiff = Math.abs(pageTranscriptWords.length - expectedWordsInPage);
        
        // Allow 30% variance due to speech rate variations
        if (wordCountDiff > Math.max(3, expectedWordsInPage * 0.3)) {
          logger.warn(`Page ${i} transcript word count may be inconsistent:`, {
            pageWords: pageTranscriptWords.length,
            expectedWords: expectedWordsInPage,
            difference: wordCountDiff,
            pageTimeRange: `${pageStartTime.toFixed(2)}s - ${nextPageStartTime.toFixed(2)}s`,
            pageProportion: `${(pageProportion * 100).toFixed(1)}%`
          });
        }
      }
    }

    // Normalize timings relative to page start using shared utility
    const normalizedTimings = normalizeWordTimingsForPage(pageWordTimings, pageStartTime);

    // Validate normalized timings
    const validation = validateWordTimingArray(normalizedTimings);
    if (!validation.valid && normalizedTimings.length > 0) {
      logHelpers.logValidationWarnings(i, validation.errors);
    }

    pageSegments.push({
      transcript: pageTranscript,
      wordTimings: normalizedTimings
    });

    // Log page segment info for debugging
    if (normalizedTimings.length > 0) {
      const timeRange = `${pageStartTime.toFixed(2)}s - ${nextPageStartTime.toFixed(2)}s`;
      logHelpers.logPageSegment(i, normalizedTimings.length, pageTranscript.length, timeRange);
    } else {
      logger.warn(`Page ${i} has no word timings. Time range: ${pageStartTime.toFixed(2)}s - ${nextPageStartTime.toFixed(2)}s`);
    }
  }

  // Verify no words were completely lost (all words should appear in at least one page)
  const totalWordsInSegments = pageSegments.reduce((sum, segment) => sum + segment.wordTimings.length, 0);
  const originalWordCount = fullTranscription.wordTimings.length;
  
  // Note: totalWordsInSegments may be > originalWordCount if words span multiple pages
  if (totalWordsInSegments === 0 && originalWordCount > 0) {
    logger.error('WARNING: All words were lost during page splitting!', {
      originalWordCount,
      pageCount: pages.length,
      pageTimeRanges: pages.map((p, i) => ({
        page: i,
        start: p.startTime ?? 0,
        end: i + 1 < pages.length ? (pages[i + 1].startTime ?? audioDuration) : audioDuration
      }))
    });
  }

  return pageSegments;
}

/**
 * Validates word timings for consistency
 * @deprecated Use validateWordTimingArray from './validation' instead
 * This function is kept for backward compatibility
 */
export function validateWordTimings(wordTimings: WordTiming[]): {
  valid: boolean;
  errors: string[];
} {
  const result = validateWordTimingArray(wordTimings);
  return {
    valid: result.valid,
    errors: result.errors,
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
