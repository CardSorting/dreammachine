/**
 * No-Op Progress Reporter
 * Implementation for contexts without progress tracking
 * 
 * @module services/shared/progress/NoOpProgressReporter
 */

import type { IProgressReporter } from './UnifiedProgressReporter';

/**
 * No-op progress reporter
 * Silently ignores all progress updates
 * Useful for contexts where progress tracking is not needed
 */
export class NoOpProgressReporter implements IProgressReporter {
  update(_stage: string, _progress: number, _message?: string): void {
    // No-op
  }

  complete(_message?: string): void {
    // No-op
  }

  error(_error: string | Error): void {
    // No-op
  }
}
