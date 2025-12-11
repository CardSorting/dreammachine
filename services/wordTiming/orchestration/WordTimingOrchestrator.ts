/**
 * Word Timing Orchestrator
 * Encapsulates all story preparation logic for word timings
 * Provides clean interface for video export orchestrator
 */

import { Story, StoryPage } from '@/types';
import { PageSegment } from '../shared/types';
import { extractAndSplitTranscriptAction } from '@/app/actions/wordTiming';
import { getWordTimingsForPage } from '../client/wordTimingClient';
import {
  transformPageSegmentToStoryPage,
  ensurePageHasTimingsAndTranscript,
  generateTranscriptFromWordTimings,
} from '../shared/transformers';
import { validateWordTimingArray } from '../shared/validation';
import { logger, logHelpers } from '../shared/logger';

/**
 * Options for preparing story with timings
 */
export interface PrepareStoryOptions {
  preferExistingTimings?: boolean;
  preferExistingTranscript?: boolean;
  fallbackToNarration?: boolean;
  isTestMode?: boolean;
}

/**
 * Result of story preparation
 */
export interface PrepareStoryResult {
  story: Story;
  source: 'deepgram' | 'estimated';
  totalWords: number;
  pagesWithTimings: number;
  totalPages: number;
}

/**
 * Word Timing Orchestrator
 * Handles all word timing preparation logic for stories
 */
export class WordTimingOrchestrator {
  /**
   * Prepares a story with word timings
   * Attempts to extract from audio first, falls back to estimation
   * 
   * @param story - Story to prepare
   * @param audioBlob - Audio blob for extraction
   * @param audioDuration - Total audio duration in seconds
   * @param options - Preparation options
   * @returns Prepared story with word timings
   */
  async prepareStoryWithTimings(
    story: Story,
    audioBlob: Blob,
    audioDuration: number,
    options: PrepareStoryOptions = {}
  ): Promise<PrepareStoryResult> {
    const {
      preferExistingTimings = true,
      preferExistingTranscript = true,
      fallbackToNarration = true,
      isTestMode = false,
    } = options;

    let pageSegments: PageSegment[] | null = null;
    let usedDeepgram = false;

    // Attempt to extract word timings from audio (skip in test mode)
    if (!isTestMode) {
      try {
        logger.info('Attempting to extract word timings from audio using Deepgram...');
        const result = await extractAndSplitTranscriptAction(
          audioBlob,
          story,
          audioDuration
        );

        if (result.success && result.pages && result.pages.length > 0) {
          // Validate that we got meaningful word timings
          const totalWords = result.pages.reduce(
            (sum, page) => sum + (page.wordTimings?.length || 0),
            0
          );

          if (totalWords > 0) {
            // Transform response pages to PageSegment format
            pageSegments = result.pages.map((page) => ({
              transcript: page.transcript || '',
              wordTimings: page.wordTimings.map((wt) => ({
                word: wt.word,
                startTime: wt.startTime,
                endTime: wt.endTime,
                confidence: wt.confidence,
              })),
            }));
            usedDeepgram = true;
            logger.info(
              `Successfully extracted word timings from Deepgram: ${totalWords} words across ${result.pages.length} pages`
            );
          } else {
            logger.warn(
              'Deepgram returned empty word timings. Falling back to estimated timings.'
            );
          }
        } else {
          logger.warn(
            `Deepgram extraction failed or returned no pages: ${result.error || 'Unknown error'}`
          );
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        logger.warn(
          `Could not extract audio transcript from Deepgram, will use estimated timings: ${errorMessage}`
        );
      }
    } else {
      logger.info('Test mode: skipping Deepgram extraction');
    }

    // Prepare story pages with timings
    const storyWithTimings = { ...story };

    if (pageSegments && pageSegments.length > 0) {
      // Use extracted word timings from audio
      storyWithTimings.pages = story.pages.map((page, index) => {
        const segment = pageSegments![index];

        // If no segment for this page, fall back to estimated timings
        if (!segment || !segment.wordTimings || segment.wordTimings.length === 0) {
          logger.warn(
            `Page ${index} has no Deepgram timings, using estimated timings`
          );

          return this.createPageWithEstimatedTimings(
            page,
            index,
            story.pages,
            audioDuration
          );
        }

        // Transform segment to story page
        return transformPageSegmentToStoryPage(page, segment, {
          preferExistingTimings,
          preferExistingTranscript,
          fallbackToNarration,
        });
      });
    } else {
      // Fallback: Estimate word timings using client-side utilities
      logger.info(
        'Using estimated word timings (Deepgram not available or failed)'
      );

      storyWithTimings.pages = story.pages.map((page, index) => {
        // Always ensure word timings exist
        if (!page.wordTimings || page.wordTimings.length === 0) {
          return this.createPageWithEstimatedTimings(
            page,
            index,
            story.pages,
            audioDuration
          );
        }

        // Ensure transcript exists even if word timings are already present
        const transcript =
          page.transcript ||
          (page.wordTimings && page.wordTimings.length > 0
            ? generateTranscriptFromWordTimings(page.wordTimings)
            : page.narration || '');

        return {
          ...page,
          transcript,
        };
      });
    }

    // Validate that all pages have word timings
    const pagesWithoutTimings = storyWithTimings.pages.filter(
      (page) => !page.wordTimings || page.wordTimings.length === 0
    );

    if (pagesWithoutTimings.length > 0) {
      logger.error(
        `WARNING: ${pagesWithoutTimings.length} pages still have no word timings after processing!`
      );
      // Generate timings for any remaining pages without them
      storyWithTimings.pages = storyWithTimings.pages.map((page, index) => {
        if (!page.wordTimings || page.wordTimings.length === 0) {
          return this.createPageWithEstimatedTimings(
            page,
            index,
            story.pages,
            audioDuration
          );
        }
        return page;
      });
    }

    // Final validation and logging
    const totalWords = storyWithTimings.pages.reduce(
      (sum, page) => sum + (page.wordTimings?.length || 0),
      0
    );
    const pagesWithTimings = storyWithTimings.pages.filter(
      (page) => page.wordTimings && page.wordTimings.length > 0
    ).length;

    logHelpers.logWordTimingPreparation(
      usedDeepgram ? 'Deepgram' : 'Estimated',
      totalWords,
      pagesWithTimings,
      storyWithTimings.pages.length
    );

    return {
      story: storyWithTimings,
      source: usedDeepgram ? 'deepgram' : 'estimated',
      totalWords,
      pagesWithTimings,
      totalPages: storyWithTimings.pages.length,
    };
  }

  /**
   * Creates a page with estimated timings
   * Helper method to reduce duplication
   */
  private createPageWithEstimatedTimings(
    page: StoryPage,
    index: number,
    allPages: StoryPage[],
    audioDuration: number
  ): StoryPage {
    const pageStartTime = page.startTime || 0;
    const nextPageStartTime =
      index + 1 < allPages.length
        ? allPages[index + 1].startTime ?? audioDuration
        : audioDuration;

    const estimatedTimings = getWordTimingsForPage(page, nextPageStartTime);

    // Generate transcript from estimated word timings or use narration
    const transcript =
      page.transcript ||
      (estimatedTimings.length > 0
        ? generateTranscriptFromWordTimings(estimatedTimings)
        : page.narration || '');

    return {
      ...page,
      wordTimings: estimatedTimings,
      transcript,
    };
  }
}

/**
 * Singleton instance for convenience
 */
export const wordTimingOrchestrator = new WordTimingOrchestrator();
