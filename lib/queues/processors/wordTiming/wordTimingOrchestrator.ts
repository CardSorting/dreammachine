/**
 * Word Timing Orchestrator for Queue
 * Coordinates word timing extraction workflow
 */

import type {
  WordTimingJobData,
  WordTimingJobResult,
} from '../../types';
import { loadAudioBuffer } from './services/audioService';
import { WordTimingProgressService } from './services/progressService';
import { transcribeAudio } from '@/services/wordTiming/server/deepgramService';
import { transformDeepgramResponse } from '@/services/wordTiming/server/deepgramTransformer';
import { splitTranscriptByPages } from '@/services/wordTiming/shared/wordTimingUtils';
import { getStoryById } from '@/lib/supabase/server/services/storyService';
import { logger } from '@/services/wordTiming/shared/logger';

/**
 * Dependencies for the orchestrator
 */
export interface WordTimingOrchestratorDependencies {
  // Future: Add any dependencies here if needed
}

/**
 * Word Timing Orchestrator
 * Coordinates the word timing extraction process
 */
export class WordTimingOrchestrator {
  constructor(
    private readonly dependencies: WordTimingOrchestratorDependencies,
    private readonly progressService: WordTimingProgressService
  ) {}

  /**
   * Execute the word timing extraction workflow
   */
  async execute(jobData: WordTimingJobData): Promise<WordTimingJobResult> {
    const { audioId, storyId, audioDuration, languageCode } = jobData;

    try {
      // Stage 1: Load audio
      this.progressService.queued();
      
      logger.info('Starting word timing extraction', {
        audioId,
        storyId,
        audioDuration,
        languageCode: languageCode || 'en-US',
      });

      const audioBuffer = await loadAudioBuffer(audioId);

      // Stage 2: Transcribe with Deepgram
      this.progressService.transcribing();
      
      const deepgramResponse = await transcribeAudio(
        audioBuffer,
        languageCode || 'en-US'
      );

      // Stage 3: Transform response
      this.progressService.processing();
      
      const transcriptionResult = transformDeepgramResponse(deepgramResponse);

      // Stage 4: Load story and split by pages
      // Use allowPublic=true since queue jobs may not have user context
      const story = await getStoryById(storyId, true);
      if (!story) {
        throw new Error(`Story not found: ${storyId}`);
      }

      // Validate that story has pages (required for word timing splitting)
      if (!story.pages || story.pages.length === 0) {
        throw new Error(
          `Story ${storyId} has no pages. Word timing extraction requires story pages to split the transcript.`
        );
      }

      const pageSegments = splitTranscriptByPages(
        transcriptionResult,
        story.pages,
        audioDuration
      );

      // Stage 5: Complete
      this.progressService.complete();

      logger.info('Word timing extraction complete', {
        audioId,
        storyId,
        totalPages: pageSegments.length,
        pagesWithWords: pageSegments.filter(p => p.wordTimings.length > 0).length,
      });

      return {
        success: true,
        pages: pageSegments.map(segment => ({
          transcript: segment.transcript,
          wordTimings: segment.wordTimings.map(wt => ({
            word: wt.word,
            startTime: wt.startTime,
            endTime: wt.endTime,
            confidence: wt.confidence,
          })),
        })),
      };
    } catch (error) {
      const errorMessage = this.extractErrorMessage(error);
      logger.error('Word timing extraction failed', {
        audioId,
        storyId,
        error: errorMessage,
      });

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Extract error message from error object
   */
  private extractErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    return 'Unknown error occurred';
  }
}

