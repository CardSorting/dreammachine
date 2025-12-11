/**
 * Progress Service for Video Processing
 * @deprecated Video processing has been removed
 * Handles job progress updates with type safety
 */

import type { Job } from 'bullmq';
import { PROGRESS_STAGES, PROGRESS_CALCULATORS } from '../config';

/**
 * @deprecated Video processing has been removed
 */
type VideoProcessingJobProgress = {
  stage: 'extending' | 'extracting' | 'replacing-audio' | 'uploading' | 'complete';
  progress: number;
  message?: string;
};

/**
 * Progress Service
 * Provides typed methods for updating video processing job progress
 */
export class VideoProgressService {
  constructor(private readonly job: Job) {}

  /**
   * Update job progress
   */
  update(
    stage: VideoProcessingJobProgress['stage'],
    progress: number,
    message: string
  ): void {
    const progressData: VideoProcessingJobProgress = {
      stage,
      progress,
      message,
    };

    this.job.updateProgress(progressData).catch((err) => {
      console.error('Failed to update job progress:', err);
    });
  }

  /**
   * Update to extending stage
   */
  extending(message: string = 'Starting video extension...'): void {
    this.update(
      PROGRESS_STAGES.EXTENDING.stage,
      PROGRESS_STAGES.EXTENDING.progress,
      message
    );
  }

  /**
   * Update extension progress with percentage
   */
  extendingProgress(
    baseProgress: number,
    extensionProgress: number,
    range: number,
    message: string
  ): void {
    const calculatedProgress = PROGRESS_CALCULATORS.extensionProgress(
      baseProgress,
      extensionProgress,
      range
    );
    this.update(
      PROGRESS_STAGES.EXTENDING.stage,
      calculatedProgress,
      message
    );
  }

  /**
   * Update to extracting stage
   */
  extracting(message: string = 'Extracting audio...'): void {
    this.update(
      PROGRESS_STAGES.EXTRACTING.stage,
      PROGRESS_STAGES.EXTRACTING.progress,
      message
    );
  }

  /**
   * Update to replacing audio stage
   */
  replacingAudio(message: string = 'Replacing audio...'): void {
    this.update(
      PROGRESS_STAGES.REPLACING_AUDIO.stage,
      PROGRESS_STAGES.REPLACING_AUDIO.progress,
      message
    );
  }

  /**
   * Update to uploading stage
   */
  uploading(message: string = 'Uploading video...'): void {
    this.update(
      PROGRESS_STAGES.UPLOADING.stage,
      PROGRESS_STAGES.UPLOADING.progress,
      message
    );
  }

  /**
   * Update to complete stage
   */
  complete(message: string = 'Video processing complete!'): void {
    this.update(
      PROGRESS_STAGES.COMPLETE.stage,
      PROGRESS_STAGES.COMPLETE.progress,
      message
    );
  }
}
