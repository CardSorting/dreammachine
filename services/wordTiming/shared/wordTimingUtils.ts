import { WordTiming, StoryPage } from '@/types';
import { AudioTranscriptionResult, PageSegment } from './types';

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
    console.warn('[WordTiming] No word timings to split. Returning empty segments for all pages.');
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
    const pageTranscript = pageWordTimings
      .map(timing => timing.word)
      .filter(word => word && word.trim().length > 0)
      .join(' ');

    // Normalize timings relative to page start using shared utility
    const normalizedTimings = normalizeWordTimingsForPage(pageWordTimings, pageStartTime);

    // Validate normalized timings
    const validation = validateWordTimings(normalizedTimings);
    if (!validation.valid && normalizedTimings.length > 0) {
      console.warn(`[WordTiming] Validation warnings for page ${i}:`, validation.errors);
    }

    pageSegments.push({
      transcript: pageTranscript,
      wordTimings: normalizedTimings
    });

    // Log page segment info for debugging
    if (normalizedTimings.length > 0) {
      console.log(`[WordTiming] Page ${i} segment:`, {
        wordCount: normalizedTimings.length,
        transcriptLength: pageTranscript.length,
        timeRange: `${pageStartTime.toFixed(2)}s - ${nextPageStartTime.toFixed(2)}s`,
        normalizedRange: `${normalizedTimings[0]?.startTime.toFixed(2)}s - ${normalizedTimings[normalizedTimings.length - 1]?.endTime.toFixed(2)}s`
      });
    } else {
      console.warn(`[WordTiming] Page ${i} has no word timings. Time range: ${pageStartTime.toFixed(2)}s - ${nextPageStartTime.toFixed(2)}s`);
    }
  }

  // Verify no words were completely lost (all words should appear in at least one page)
  const totalWordsInSegments = pageSegments.reduce((sum, segment) => sum + segment.wordTimings.length, 0);
  const originalWordCount = fullTranscription.wordTimings.length;
  
  // Note: totalWordsInSegments may be > originalWordCount if words span multiple pages
  if (totalWordsInSegments === 0 && originalWordCount > 0) {
    console.error('[WordTiming] WARNING: All words were lost during page splitting!', {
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
