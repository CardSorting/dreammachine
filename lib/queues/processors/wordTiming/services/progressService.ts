/**
 * Progress Service for Word Timing Queue
 * Handles job progress updates with type safety
 */

import type { Job } from 'bullmq';
import type { WordTimingJobProgress } from '../../../types';

/**
 * Progress stages for word timing jobs
 */
const PROGRESS_STAGES = {
  QUEUED: { stage: 'queued' as const, progress: 0 },
  TRANSCRIBING: { stage: 'transcribing' as const, progress: 50 },
  PROCESSING: { stage: 'processing' as const, progress: 80 },
  COMPLETE: { stage: 'complete' as const, progress: 100 },
} as const;

/**
 * Progress Service
 * Provides typed methods for updating word timing job progress
 */
export class WordTimingProgressService {
  constructor(private readonly job: Job) {}

  /**
   * Update job progress
   */
  update(stage: WordTimingJobProgress['stage'], progress: number, message?: string): void {
    const progressData: WordTimingJobProgress = {
      stage,
      progress,
      message,
    };

    this.job.updateProgress(progressData).catch((err) => {
      console.error('Failed to update job progress:', err);
    });
  }

  /**
   * Update to queued stage
   */
  queued(): void {
    this.update(
      PROGRESS_STAGES.QUEUED.stage,
      PROGRESS_STAGES.QUEUED.progress,
      'Word timing job queued'
    );
  }

  /**
   * Update to transcribing stage
   */
  transcribing(message: string = 'Transcribing audio with Deepgram...'): void {
    this.update(
      PROGRESS_STAGES.TRANSCRIBING.stage,
      PROGRESS_STAGES.TRANSCRIBING.progress,
      message
    );
  }

  /**
   * Update to processing stage
   */
  processing(message: string = 'Processing transcription results...'): void {
    this.update(
      PROGRESS_STAGES.PROCESSING.stage,
      PROGRESS_STAGES.PROCESSING.progress,
      message
    );
  }

  /**
   * Update to complete stage
   */
  complete(message: string = 'Word timing extraction complete!'): void {
    this.update(
      PROGRESS_STAGES.COMPLETE.stage,
      PROGRESS_STAGES.COMPLETE.progress,
      message
    );
  }
}

