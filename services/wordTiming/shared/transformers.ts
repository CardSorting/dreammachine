import { WordTiming, StoryPage } from '@/types';
import { PageSegment } from './types';
import { normalizeWordTimingsForPage } from './wordTimingUtils';

/**
 * Word timing response type
 * Used for API responses and transformations
 */
export interface WordTimingResponse {
  word: string;
  startTime: number;
  endTime: number;
  confidence?: number;
}

/**
 * Generates a transcript string from word timings
 * Single source of truth for transcript generation
 * 
 * @param wordTimings - Array of word timings
 * @param options - Options for transcript generation
 * @returns Transcript string
 */
export function generateTranscriptFromWordTimings(
  wordTimings: WordTiming[],
  options: {
    filterEmpty?: boolean;
    trim?: boolean;
  } = {}
): string {
  const { filterEmpty = true, trim = true } = options;

  if (!wordTimings || wordTimings.length === 0) {
    return '';
  }

  let transcript = wordTimings
    .map(timing => timing.word)
    .filter(word => {
      if (filterEmpty) {
        return word && word.trim().length > 0;
      }
      return word !== undefined && word !== null;
    })
    .join(' ');

  if (trim) {
    transcript = transcript.trim();
  }

  return transcript;
}

/**
 * Transforms a single WordTiming to WordTimingResponse
 * Single source of truth for word timing transformation
 * 
 * @param timing - Word timing to transform
 * @returns Word timing response
 */
export function transformWordTimingToResponse(timing: WordTiming): WordTimingResponse {
  return {
    word: timing.word,
    startTime: timing.startTime,
    endTime: timing.endTime,
    confidence: timing.confidence,
  };
}

/**
 * Transforms an array of WordTiming to WordTimingResponse[]
 * Batch transformation utility
 * 
 * @param timings - Array of word timings to transform
 * @returns Array of word timing responses
 */
export function transformWordTimingsArray(timings: WordTiming[]): WordTimingResponse[] {
  return timings.map(transformWordTimingToResponse);
}

/**
 * Normalizes a word timing to ensure valid values
 * Clamps negative start times to 0 and ensures endTime > startTime
 * 
 * @param timing - Word timing to normalize
 * @returns Normalized word timing
 */
export function normalizeWordTiming(timing: WordTiming): WordTiming {
  const clampedStart = Math.max(0, timing.startTime);
  const clampedEnd = Math.max(clampedStart + 0.01, timing.endTime); // Minimum 10ms duration

  return {
    ...timing,
    startTime: clampedStart,
    endTime: clampedEnd,
  };
}

/**
 * Normalizes an array of word timings
 * 
 * @param timings - Array of word timings to normalize
 * @returns Array of normalized word timings
 */
export function normalizeWordTimings(timings: WordTiming[]): WordTiming[] {
  return timings.map(normalizeWordTiming);
}

/**
 * Transforms a page segment to a story page with word timings and transcript
 * Consolidates orchestrator logic for page transformation
 * 
 * @param page - Original story page
 * @param segment - Page segment with transcript and word timings
 * @param options - Transformation options
 * @returns Transformed story page
 */
export function transformPageSegmentToStoryPage(
  page: StoryPage,
  segment: PageSegment,
  options: {
    preferExistingTimings?: boolean;
    preferExistingTranscript?: boolean;
    fallbackToNarration?: boolean;
  } = {}
): StoryPage {
  const {
    preferExistingTimings = true,
    preferExistingTranscript = true,
    fallbackToNarration = true,
  } = options;

  // Determine word timings: prefer existing if enabled, otherwise use segment
  const wordTimings =
    preferExistingTimings && page.wordTimings && page.wordTimings.length > 0
      ? page.wordTimings
      : segment.wordTimings;

  // Determine transcript: prioritize Deepgram segment transcript when available
  // Priority order:
  // 1. segment.transcript (Deepgram transcript) - always use when available
  // 2. Generate from word timings (if from Deepgram, this is correct)
  // 3. page.transcript (only if preferExistingTranscript and no segment data)
  // 4. page.narration (only if fallbackToNarration and no Deepgram data)
  let transcript: string;
  if (segment.transcript) {
    // Priority 1: Deepgram transcript - always use when available
    transcript = segment.transcript;
  } else if (wordTimings.length > 0) {
    // Priority 2: Generate from word timings (correct if word timings are from Deepgram)
    transcript = generateTranscriptFromWordTimings(wordTimings);
  } else if (preferExistingTranscript && page.transcript) {
    // Priority 3: Only use existing page transcript if no segment data and option is enabled
    transcript = page.transcript;
  } else if (fallbackToNarration && page.narration) {
    // Priority 4: Only fall back to narration if no Deepgram data and option is enabled
    transcript = page.narration;
  } else {
    transcript = '';
  }

  return {
    ...page,
    transcript,
    wordTimings,
  };
}

/**
 * Transforms multiple page segments to story pages
 * 
 * @param pages - Original story pages
 * @param segments - Page segments with transcripts and word timings
 * @param options - Transformation options
 * @returns Array of transformed story pages
 */
export function transformPageSegmentsToStoryPages(
  pages: StoryPage[],
  segments: PageSegment[],
  options: {
    preferExistingTimings?: boolean;
    preferExistingTranscript?: boolean;
    fallbackToNarration?: boolean;
  } = {}
): StoryPage[] {
  return pages.map((page, index) => {
    const segment = segments[index];
    
    // If no segment for this page, return page as-is (or with estimated timings)
    if (!segment || !segment.wordTimings || segment.wordTimings.length === 0) {
      return page;
    }

    return transformPageSegmentToStoryPage(page, segment, options);
  });
}

/**
 * Ensures a story page has word timings and transcript
 * If missing, generates them from available data
 * 
 * @param page - Story page to ensure
 * @param estimatedTimings - Optional estimated timings to use as fallback
 * @returns Story page with guaranteed word timings and transcript
 */
export function ensurePageHasTimingsAndTranscript(
  page: StoryPage,
  estimatedTimings?: WordTiming[]
): StoryPage {
  // Ensure word timings exist
  let wordTimings = page.wordTimings;
  if (!wordTimings || wordTimings.length === 0) {
    wordTimings = estimatedTimings || [];
  }

  // Ensure transcript exists
  let transcript = page.transcript;
  if (!transcript) {
    if (wordTimings.length > 0) {
      transcript = generateTranscriptFromWordTimings(wordTimings);
    } else if (page.narration) {
      transcript = page.narration;
    } else {
      transcript = '';
    }
  }

  return {
    ...page,
    wordTimings,
    transcript,
  };
}

/**
 * Creates a page segment from word timings and optional transcript
 * 
 * @param wordTimings - Word timings for the page
 * @param transcript - Optional transcript (will be generated if not provided)
 * @returns Page segment
 */
export function createPageSegment(
  wordTimings: WordTiming[],
  transcript?: string
): PageSegment {
  const finalTranscript =
    transcript || generateTranscriptFromWordTimings(wordTimings);

  return {
    transcript: finalTranscript,
    wordTimings,
  };
}
