/**
 * Progress Service for Story Generation
 * Handles job progress updates with type safety
 */

import type { Job } from 'bullmq';
import type { StoryGenerationJobProgress } from '../../../types';
import { PROGRESS_STAGES } from '../config';

/**
 * Progress Service
 * Provides typed methods for updating story generation job progress
 */
export class StoryProgressService {
  constructor(private readonly job: Job) {}

  /**
   * Update job progress
   */
  update(stage: StoryGenerationJobProgress['stage'], progress: number, message: string): void {
    const progressData: StoryGenerationJobProgress = {
      stage,
      progress,
      message,
    };

    this.job.updateProgress(progressData).catch((err) => {
      console.error('Failed to update job progress:', err);
    });
  }

  /**
   * Update to validating stage
   */
  validating(): void {
    this.update(
      PROGRESS_STAGES.VALIDATING.stage,
      PROGRESS_STAGES.VALIDATING.progress,
      'Validating input...'
    );
  }

  /**
   * Update to generating stage
   */
  generating(message: string = 'Generating story structure...'): void {
    this.update(
      PROGRESS_STAGES.GENERATING.stage,
      PROGRESS_STAGES.GENERATING.progress,
      message
    );
  }

  /**
   * Update to generating complete stage
   */
  generatingComplete(): void {
    this.update(
      PROGRESS_STAGES.GENERATING_COMPLETE.stage,
      PROGRESS_STAGES.GENERATING_COMPLETE.progress,
      'Story structure generated, saving...'
    );
  }

  /**
   * Update to saving stage
   */
  saving(message: string = 'Saving story to database...'): void {
    this.update(
      PROGRESS_STAGES.SAVING.stage,
      PROGRESS_STAGES.SAVING.progress,
      message
    );
  }

  /**
   * Update to complete stage
   */
  complete(message: string = 'Story generation complete!'): void {
    this.update(
      PROGRESS_STAGES.COMPLETE.stage,
      PROGRESS_STAGES.COMPLETE.progress,
      message
    );
  }
}

/**
 * Factory function to create a StoryProgressService instance
 */
export function createStoryProgressService(job: Job): StoryProgressService {
  return new StoryProgressService(job);
}
