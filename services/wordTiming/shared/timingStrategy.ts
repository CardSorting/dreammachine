import { WordTiming, StoryPage } from '@/types';
import { AudioTranscriptionResult, PageSegment } from './types';
import { splitTranscriptByPages, normalizeWordTimingsForPage } from './wordTimingUtils';
import { estimateWordTimings } from '../client/wordTimingClient';
import { generateTranscriptFromWordTimings } from './transformers';

/**
 * Timing source strategy interface
 */
export interface TimingSourceStrategy {
  /**
   * Get word timings for a single page
   */
  getWordTimingsForPage(
    page: StoryPage,
    nextPageStartTime?: number,
    audioDuration?: number
  ): WordTiming[];

  /**
   * Get word timings for all pages
   */
  getWordTimingsForPages(
    pages: StoryPage[],
    audioDuration: number
  ): PageSegment[];
}

/**
 * Audio extraction strategy - uses actual audio transcription
 * Note: This strategy requires server-side extraction to be done first
 */
export class AudioExtractionStrategy implements TimingSourceStrategy {
  private fullTranscription: AudioTranscriptionResult;

  constructor(fullTranscription: AudioTranscriptionResult) {
    this.fullTranscription = fullTranscription;
  }

  getWordTimingsForPage(
    page: StoryPage,
    nextPageStartTime?: number,
    audioDuration?: number
  ): WordTiming[] {
    // If page already has word timings from split, use them
    if (page.wordTimings && page.wordTimings.length > 0) {
      return page.wordTimings;
    }

    // Otherwise, extract from full transcription
    const pageStartTime = page.startTime || 0;
    const pageEndTime = nextPageStartTime ?? audioDuration ?? (pageStartTime + 5);
    
    const pageWordTimings = this.fullTranscription.wordTimings.filter(
      timing => timing.startTime >= pageStartTime && timing.startTime < pageEndTime
    );

    return normalizeWordTimingsForPage(pageWordTimings, pageStartTime);
  }

  getWordTimingsForPages(
    pages: StoryPage[],
    audioDuration: number
  ): PageSegment[] {
    return splitTranscriptByPages(this.fullTranscription, pages, audioDuration);
  }
}

/**
 * Estimation strategy - estimates timings from narration text
 */
export class EstimationStrategy implements TimingSourceStrategy {
  getWordTimingsForPage(
    page: StoryPage,
    nextPageStartTime?: number,
    _audioDuration?: number
  ): WordTiming[] {
    // If page already has word timings, use them
    if (page.wordTimings && page.wordTimings.length > 0) {
      return page.wordTimings;
    }

    // Estimate based on page duration
    const pageStartTime = page.startTime || 0;
    const pageEndTime = nextPageStartTime ?? (pageStartTime + 5);
    const pageDuration = Math.max(0.1, pageEndTime - pageStartTime);

    return estimateWordTimings(page, pageDuration);
  }

  getWordTimingsForPages(
    pages: StoryPage[],
    audioDuration: number
  ): PageSegment[] {
    return pages.map((page, index) => {
      const pageStartTime = page.startTime || 0;
      const nextPageStartTime = index + 1 < pages.length 
        ? (pages[index + 1].startTime ?? audioDuration)
        : audioDuration;
      
      const wordTimings = this.getWordTimingsForPage(page, nextPageStartTime, audioDuration);
      const transcript = generateTranscriptFromWordTimings(wordTimings);

      return {
        transcript,
        wordTimings
      };
    });
  }
}

/**
 * Factory function to create appropriate timing strategy
 */
export function createTimingStrategy(
  fullTranscription: AudioTranscriptionResult | null
): TimingSourceStrategy {
  if (fullTranscription && fullTranscription.wordTimings.length > 0) {
    return new AudioExtractionStrategy(fullTranscription);
  }
  return new EstimationStrategy();
}

/**
 * Get word timings using the appropriate strategy
 */
export function getWordTimingsWithStrategy(
  pages: StoryPage[],
  audioDuration: number,
  fullTranscription: AudioTranscriptionResult | null
): PageSegment[] {
  const strategy = createTimingStrategy(fullTranscription);
  return strategy.getWordTimingsForPages(pages, audioDuration);
}
