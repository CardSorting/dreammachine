import { WordTiming, StoryPage, Story } from '@/types';
import { WordTimingResponse, ExtractWordTimingsResult, ExtractAndSplitResult, EstimateWordTimingsResult, PageSegmentResponse } from './types';
import { ERROR_MESSAGES, VALIDATION } from './constants';
import { AudioTranscriptionResult } from '@/services/wordTiming/shared/types';

/**
 * Transforms a single WordTiming to WordTimingResponse
 * Single source of truth for word timing transformation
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
 */
export function transformWordTimingsArray(timings: WordTiming[]): WordTimingResponse[] {
  return timings.map(transformWordTimingToResponse);
}

/**
 * Creates a success response for extractWordTimingsAction
 */
export function createExtractWordTimingsSuccess(
  transcript: string,
  wordTimings: WordTiming[]
): ExtractWordTimingsResult {
  return {
    success: true,
    transcript,
    wordTimings: transformWordTimingsArray(wordTimings),
    error: null,
  };
}

/**
 * Creates an error response for extractWordTimingsAction
 */
export function createExtractWordTimingsError(error: string): ExtractWordTimingsResult {
  return {
    success: false,
    transcript: null,
    wordTimings: null,
    error,
  };
}

/**
 * Creates a success response for extractAndSplitTranscriptAction
 */
export function createExtractAndSplitSuccess(
  pageSegments: Array<{ transcript: string; wordTimings: WordTiming[] }>
): ExtractAndSplitResult {
  return {
    success: true,
    pages: pageSegments.map((segment): PageSegmentResponse => ({
      transcript: segment.transcript,
      wordTimings: transformWordTimingsArray(segment.wordTimings),
    })),
    error: null,
  };
}

/**
 * Creates an error response for extractAndSplitTranscriptAction
 */
export function createExtractAndSplitError(error: string): ExtractAndSplitResult {
  return {
    success: false,
    pages: null,
    error,
  };
}

/**
 * Creates a success response for estimateWordTimingsAction
 */
export function createEstimateWordTimingsSuccess(wordTimings: WordTiming[]): EstimateWordTimingsResult {
  return {
    success: true,
    wordTimings: transformWordTimingsArray(wordTimings),
    error: null,
  };
}

/**
 * Creates an error response for estimateWordTimingsAction
 */
export function createEstimateWordTimingsError(error: string): EstimateWordTimingsResult {
  return {
    success: false,
    wordTimings: null,
    error,
  };
}

/**
 * Validates audio blob input
 */
export function validateAudioBlob(audioBlob: Blob | null | undefined): string | null {
  if (!audioBlob) {
    return ERROR_MESSAGES.INVALID_AUDIO_BLOB;
  }
  if (!(audioBlob instanceof Blob)) {
    return ERROR_MESSAGES.INVALID_AUDIO_BLOB;
  }
  if (audioBlob.size <= VALIDATION.MIN_AUDIO_SIZE) {
    return ERROR_MESSAGES.INVALID_AUDIO_BLOB;
  }
  return null;
}

/**
 * Validates story input
 */
export function validateStory(story: Story | null | undefined): string | null {
  if (!story) {
    return ERROR_MESSAGES.INVALID_STORY;
  }
  if (!story.pages || story.pages.length === 0) {
    return ERROR_MESSAGES.INVALID_STORY;
  }
  return null;
}

/**
 * Validates story page input
 */
export function validatePage(page: StoryPage | null | undefined): string | null {
  if (!page) {
    return ERROR_MESSAGES.INVALID_PAGE;
  }
  if (!page.narration || page.narration.trim().length === 0) {
    return ERROR_MESSAGES.INVALID_PAGE;
  }
  return null;
}

/**
 * Validates page duration input
 */
export function validatePageDuration(pageDuration: number): string | null {
  if (typeof pageDuration !== 'number' || isNaN(pageDuration) || pageDuration <= VALIDATION.MIN_PAGE_DURATION) {
    return ERROR_MESSAGES.INVALID_PAGE_DURATION;
  }
  return null;
}

/**
 * Validates audio duration input
 */
export function validateAudioDuration(audioDuration: number): string | null {
  if (typeof audioDuration !== 'number' || isNaN(audioDuration) || audioDuration <= VALIDATION.MIN_AUDIO_DURATION) {
    return ERROR_MESSAGES.INVALID_AUDIO_DURATION;
  }
  return null;
}

/**
 * Validates that extraction result has word timings
 * Type guard that narrows the type to AudioTranscriptionResult
 */
export function validateExtractionResult(
  result: AudioTranscriptionResult | null | undefined
): result is AudioTranscriptionResult {
  return result !== null && result !== undefined && result.wordTimings.length > 0;
}
