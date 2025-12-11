/**
 * Callback Progress Reporter
 * Implementation for client hooks and server actions using callbacks
 * 
 * @module services/shared/progress/CallbackProgressReporter
 */

import type { IProgressReporter, ProgressCallback } from './UnifiedProgressReporter';

/**
 * Callback-based progress reporter
 * Uses a simple callback function for progress updates
 */
export class CallbackProgressReporter implements IProgressReporter {
  constructor(
    private readonly callback: ProgressCallback,
    private readonly onError?: (error: string) => void
  ) {}

  update(stage: string, progress: number, message?: string): void {
    const displayMessage = message || `Stage: ${stage}`;
    this.callback(displayMessage, progress);
  }

  complete(message?: string): void {
    this.update('complete', 100, message || 'Complete');
  }

  error(error: string | Error): void {
    const errorMessage = error instanceof Error ? error.message : error;
    if (this.onError) {
      this.onError(errorMessage);
    } else {
      this.callback(`Error: ${errorMessage}`, 0);
    }
  }
}
