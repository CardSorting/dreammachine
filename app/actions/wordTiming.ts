'use server';

import { getErrorMessage } from '@/lib/supabase/errors';
import { extractWordTimingsFromAudio } from '@/services/wordTiming/server/wordTimingExtractor';
import { splitTranscriptByPages } from '@/services/wordTiming/shared/wordTimingUtils';
import { estimateWordTimings } from '@/services/wordTiming/client/wordTimingClient';
import { StoryPage, Story } from '@/types';
import { ExtractWordTimingsResult, ExtractAndSplitResult, EstimateWordTimingsResult } from './wordTiming/types';
import {
  createExtractWordTimingsSuccess,
  createExtractWordTimingsError,
  createExtractAndSplitSuccess,
  createExtractAndSplitError,
  createEstimateWordTimingsSuccess,
  createEstimateWordTimingsError,
  validateAudioBlob,
  validateStory,
  validatePage,
  validatePageDuration,
  validateAudioDuration,
  validateExtractionResult,
} from './wordTiming/utils';
import { ERROR_MESSAGES, DEFAULT_LANGUAGE_CODE } from './wordTiming/constants';
import { logger, logHelpers } from './wordTiming/logger';

/**
 * Extract word-level timings and transcript from audio file
 * 
 * @param audioBlob - Audio file as Blob (will be converted from base64 or File)
 * @param languageCode - Language code for speech recognition (default: 'en-US')
 * @returns Transcript, word timings array, or error
 */
export async function extractWordTimingsAction(
  audioBlob: Blob,
  languageCode: string = DEFAULT_LANGUAGE_CODE,
  abortSignal?: AbortSignal
): Promise<ExtractWordTimingsResult> {
  // Input validation
  const audioValidationError = validateAudioBlob(audioBlob);
  if (audioValidationError) {
    return createExtractWordTimingsError(audioValidationError);
  }

  // Check if already aborted
  if (abortSignal?.aborted) {
    return createExtractWordTimingsError('Operation aborted');
  }

  try {
    const result = await extractWordTimingsFromAudio(audioBlob, languageCode, abortSignal);
    
    // Early return for empty results
    if (!validateExtractionResult(result)) {
      return createExtractWordTimingsError(ERROR_MESSAGES.NO_WORD_TIMINGS_EXTRACTED);
    }

    return createExtractWordTimingsSuccess(result.transcript, result.wordTimings);
  } catch (error: unknown) {
    const errorMessage = getErrorMessage(error);
    logger.error('Error extracting word timings', { error: errorMessage });
    return createExtractWordTimingsError(errorMessage);
  }
}

/**
 * Extract and split transcript by story pages
 * 
 * @param audioBlob - Audio file as Blob
 * @param story - Story with pages and timing information
 * @param audioDuration - Total audio duration in seconds
 * @param languageCode - Language code for speech recognition (default: 'en-US')
 * @returns Pages with transcript and word timings, or error
 */
export async function extractAndSplitTranscriptAction(
  audioBlob: Blob,
  story: Story,
  audioDuration: number,
  languageCode: string = DEFAULT_LANGUAGE_CODE,
  abortSignal?: AbortSignal
): Promise<ExtractAndSplitResult> {
  // Input validation
  const audioValidationError = validateAudioBlob(audioBlob);
  if (audioValidationError) {
    return createExtractAndSplitError(audioValidationError);
  }

  const storyValidationError = validateStory(story);
  if (storyValidationError) {
    return createExtractAndSplitError(storyValidationError);
  }

  const audioDurationError = validateAudioDuration(audioDuration);
  if (audioDurationError) {
    return createExtractAndSplitError(audioDurationError);
  }

  try {
    logHelpers.logExtractionWithStory(
      audioBlob.size,
      story.pages.length,
      audioDuration,
      languageCode
    );

    // Check if aborted before starting
    if (abortSignal?.aborted) {
      return createExtractAndSplitError('Operation aborted');
    }

    const result = await extractWordTimingsFromAudio(audioBlob, languageCode, abortSignal);
    
    // Check if aborted during extraction
    if (abortSignal?.aborted) {
      return createExtractAndSplitError('Operation aborted during extraction');
    }
    
    // Early return for empty results
    if (!validateExtractionResult(result)) {
      logger.warn('No transcript extracted from audio');
      return createExtractAndSplitError(ERROR_MESSAGES.NO_TRANSCRIPT_EXTRACTED);
    }

    logHelpers.logExtractionSuccess(result.wordTimings.length, result.transcript.length);

    const pageSegments = splitTranscriptByPages(
      { transcript: result.transcript, wordTimings: result.wordTimings },
      story.pages,
      audioDuration
    );

    // Validate page segments
    const pagesWithWords = pageSegments.filter(seg => seg.wordTimings.length > 0).length;
    const totalWordsInSegments = pageSegments.reduce((sum, seg) => sum + seg.wordTimings.length, 0);
    
    logHelpers.logSplittingComplete(
      pageSegments.length,
      pagesWithWords,
      totalWordsInSegments,
      result.wordTimings.length
    );

    // Log individual page segments
    pageSegments.forEach((segment, index) => {
      if (segment.wordTimings.length > 0) {
        const firstWord = segment.wordTimings[0];
        const lastWord = segment.wordTimings[segment.wordTimings.length - 1];
        const timeRange = `${firstWord.startTime.toFixed(2)}s - ${lastWord.endTime.toFixed(2)}s`;
        
        logHelpers.logPageSegment(
          index,
          segment.wordTimings.length,
          segment.transcript.length,
          timeRange
        );
      }
    });
    
    return createExtractAndSplitSuccess(pageSegments);
  } catch (error: unknown) {
    const errorMessage = getErrorMessage(error);
    logger.error('Error in extractAndSplitTranscriptAction', { error: errorMessage });
    return createExtractAndSplitError(errorMessage);
  }
}

/**
 * Estimate word timings for a story page based on narration text and page duration
 * This is a fallback method when audio-based extraction is not available
 * 
 * @param page - Story page with narration
 * @param pageDuration - Duration of the page in seconds
 * @returns Word timings array
 */
export async function estimateWordTimingsAction(
  page: StoryPage,
  pageDuration: number
): Promise<EstimateWordTimingsResult> {
  // Input validation
  const pageValidationError = validatePage(page);
  if (pageValidationError) {
    return createEstimateWordTimingsError(pageValidationError);
  }

  const durationValidationError = validatePageDuration(pageDuration);
  if (durationValidationError) {
    return createEstimateWordTimingsError(durationValidationError);
  }

  try {
    const wordTimings = estimateWordTimings(page, pageDuration);
    
    return createEstimateWordTimingsSuccess(wordTimings);
  } catch (error: unknown) {
    const errorMessage = getErrorMessage(error);
    logger.error('Error estimating word timings', { error: errorMessage });
    return createEstimateWordTimingsError(errorMessage);
  }
}
