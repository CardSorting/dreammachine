/**
 * Word Timing Orchestrator
 * Encapsulates all story preparation logic for word timings
 * Provides clean interface for video export orchestrator
 */

import { Story, StoryPage } from '@/types';
import { PageSegment } from '../shared/types';
import { getWordTimingsForPage } from '../client/wordTimingClient';
import {
  transformPageSegmentToStoryPage,
  ensurePageHasTimingsAndTranscript,
  generateTranscriptFromWordTimings,
} from '../shared/transformers';
import { validateWordTimingArray } from '../shared/validation';
import { logger, logHelpers } from '../shared/logger';
import {
  enqueueWordTimingJob,
  getWordTimingJobStatus,
  cancelWordTimingJob,
} from './wordTimingQueueService';
import type { WordTimingJobResult } from '@/lib/queues/types';

/**
 * Options for preparing story with timings
 */
export interface PrepareStoryOptions {
  preferExistingTimings?: boolean;
  preferExistingTranscript?: boolean;
  fallbackToNarration?: boolean;
  isTestMode?: boolean;
  abortSignal?: AbortSignal;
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
      abortSignal,
    } = options;

    // Check if already aborted
    if (abortSignal?.aborted) {
      logger.warn('Word timing preparation aborted before starting');
      // Return story with estimated timings as fallback
      return this.createFallbackResult(story, audioDuration);
    }

    let pageSegments: PageSegment[] | null = null;
    let usedDeepgram = false;

    // Attempt to extract word timings from audio using queue (skip in test mode)
    if (!isTestMode && story.audioId) {
      try {
        logger.info('Attempting to extract word timings from audio using Deepgram queue...');
        
        // Check abort signal before enqueueing
        if (abortSignal?.aborted) {
          logger.warn('Word timing extraction aborted before enqueueing');
          throw new Error('Operation aborted');
        }

        // Enqueue word timing job
        if (!story.id) {
          throw new Error('Story ID is required for word timing extraction');
        }

        const jobId = await enqueueWordTimingJob(
          story.audioId,
          story.id,
          audioDuration,
          story.userId || '',
          undefined // languageCode - use default
        );

        logger.info('Word timing job enqueued', { jobId });

        // Poll for job completion
        const queueResult = await this.waitForJobCompletion(jobId, abortSignal);

        // Check if aborted during polling
        if (abortSignal?.aborted) {
          logger.warn('Word timing extraction aborted during job polling');
          // Cancel the job
          try {
            await cancelWordTimingJob(jobId);
          } catch (cancelError) {
            logger.warn('Failed to cancel word timing job', { jobId, error: cancelError });
          }
          throw new Error('Operation aborted');
        }

        if (queueResult && queueResult.success && queueResult.pages && queueResult.pages.length > 0) {
          // Validate that we got meaningful word timings
          const totalWords = queueResult.pages.reduce(
            (sum, page) => sum + (page.wordTimings?.length || 0),
            0
          );

          if (totalWords > 0) {
            // Transform response pages to PageSegment format
            pageSegments = queueResult.pages.map((page, index) => {
              const segment: PageSegment = {
                transcript: page.transcript || '',
                wordTimings: page.wordTimings.map((wt) => ({
                  word: wt.word,
                  startTime: wt.startTime,
                  endTime: wt.endTime,
                  confidence: wt.confidence,
                })),
              };
              
              // Validate that transcript exists and matches word timings
              if (!segment.transcript || segment.transcript.trim().length === 0) {
                // Generate from word timings if missing (shouldn't happen with Deepgram)
                if (segment.wordTimings.length > 0) {
                  segment.transcript = generateTranscriptFromWordTimings(segment.wordTimings);
                  logger.warn(`Page ${index} had missing transcript, generated from word timings`);
                }
              }
              
              return segment;
            });
            
            // Calculate statistics
            const pagesWithTranscript = pageSegments.filter(seg => seg.transcript.trim().length > 0).length;
            const allWordTimings = pageSegments.flatMap(seg => seg.wordTimings);
            const averageConfidence = allWordTimings.length > 0
              ? allWordTimings.reduce((sum, wt) => sum + (wt.confidence ?? 1.0), 0) / allWordTimings.length
              : 0;
            
            usedDeepgram = true;
            logger.info(
              `Successfully extracted word timings from Deepgram: ${totalWords} words across ${queueResult.pages.length} pages, ${pagesWithTranscript} pages with transcript, avg confidence: ${averageConfidence.toFixed(2)}`
            );
          } else {
            logger.warn(
              'Deepgram returned empty word timings. Falling back to estimated timings.'
            );
          }
        } else {
          logger.warn(
            `Deepgram extraction failed or returned no pages: ${queueResult?.error || 'Unknown error'}`
          );
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        logger.warn(
          `Could not extract audio transcript from Deepgram, will use estimated timings: ${errorMessage}`
        );
      }
    } else {
      if (isTestMode) {
        logger.info('Test mode: skipping Deepgram extraction');
      } else if (!story.audioId) {
        logger.warn('No audioId found in story, skipping Deepgram extraction');
      }
    }

    // Prepare story pages with timings
    const storyWithTimings = { ...story };

    if (pageSegments && pageSegments.length > 0) {
      // Use extracted word timings from audio
      // When Deepgram extraction succeeded, always prioritize Deepgram transcript
      // Override options to ensure Deepgram transcript is used, not existing page transcript or narration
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
        // When Deepgram data exists, always use it - never prefer existing transcript or fall back to narration
        return transformPageSegmentToStoryPage(page, segment, {
          preferExistingTimings,
          preferExistingTranscript: false, // Deepgram transcript takes priority
          fallbackToNarration: false, // Never use narration when Deepgram data exists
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
   * Creates a fallback result when Deepgram extraction fails or is aborted
   * Ensures we always return a valid result
   */
  private createFallbackResult(story: Story, audioDuration: number): PrepareStoryResult {
    logger.info('Creating fallback result with estimated timings');
    
    const storyWithTimings = { ...story };
    storyWithTimings.pages = story.pages.map((page, index) => {
      return this.createPageWithEstimatedTimings(
        page,
        index,
        story.pages,
        audioDuration
      );
    });

    const totalWords = storyWithTimings.pages.reduce(
      (sum, page) => sum + (page.wordTimings?.length || 0),
      0
    );
    const pagesWithTimings = storyWithTimings.pages.filter(
      (page) => page.wordTimings && page.wordTimings.length > 0
    ).length;

    return {
      story: storyWithTimings,
      source: 'estimated',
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

  /**
   * Wait for word timing job completion
   * Polls the queue until job is complete, failed, or aborted
   * 
   * @param jobId - Job ID to wait for
   * @param abortSignal - Optional abort signal to cancel polling
   * @returns Job result or null if aborted/failed
   */
  private async waitForJobCompletion(
    jobId: string,
    abortSignal?: AbortSignal
  ): Promise<WordTimingJobResult | null> {
    const POLL_INTERVAL_MS = 500; // Poll every 500ms
    const MAX_WAIT_MS = 10 * 60 * 1000; // Maximum 10 minutes
    const startTime = Date.now();

    while (Date.now() - startTime < MAX_WAIT_MS) {
      // Check abort signal
      if (abortSignal?.aborted) {
        logger.warn('Job polling aborted', { jobId });
        return null;
      }

      const status = await getWordTimingJobStatus(jobId);

      if (!status) {
        logger.warn('Job status not found', { jobId });
        return null;
      }

      if (status.state === 'completed' && status.result) {
        logger.info('Word timing job completed', { jobId });
        return status.result as WordTimingJobResult;
      }

      if (status.state === 'failed') {
        logger.error('Word timing job failed', {
          jobId,
          error: status.error,
        });
        return {
          success: false,
          error: status.error || 'Job failed',
        };
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
    }

    logger.error('Word timing job timed out', { jobId, maxWaitMs: MAX_WAIT_MS });
    return {
      success: false,
      error: 'Job timed out',
    };
  }
}

/**
 * Singleton instance for convenience
 */
export const wordTimingOrchestrator = new WordTimingOrchestrator();
