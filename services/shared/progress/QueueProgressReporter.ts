/**
 * Queue Progress Reporter
 * Implementation for BullMQ job progress reporting
 * 
 * @module services/shared/progress/QueueProgressReporter
 */

import type { Job } from 'bullmq';
import type { IProgressReporter } from './UnifiedProgressReporter';

/**
 * Queue-based progress reporter
 * Updates BullMQ job progress
 */
export class QueueProgressReporter implements IProgressReporter {
  constructor(private readonly job: Job) {}

  update(stage: string, progress: number, message?: string): void {
    const progressData = {
      stage,
      progress,
      message,
    };

    this.job.updateProgress(progressData).catch((err) => {
      console.error('Failed to update job progress:', err);
    });
  }

  complete(message?: string): void {
    this.update('complete', 100, message || 'Complete');
  }

  error(error: string | Error): void {
    const errorMessage = error instanceof Error ? error.message : error;
    this.update('error', 0, `Error: ${errorMessage}`);
  }
}
