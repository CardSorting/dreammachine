/**
 * Progress Coordinator Utility
 * Unified progress callback management for batch operations
 * Prevents callback duplication and provides consistent progress tracking
 */

import type { GenerationResult, BatchGenerationOptions } from '../orchestration/types';

/**
 * Progress state tracker
 */
interface ProgressState {
  completed: number;
  total: number;
  lastProgressUpdate: number;
}

/**
 * Progress coordinator for batch operations
 * Manages progress callbacks and prevents duplicate/frequent updates
 */
export class ProgressCoordinator {
  private state: ProgressState = {
    completed: 0,
    total: 0,
    lastProgressUpdate: 0,
  };
  private readonly callbacks: {
    onProgress?: (completed: number, total: number) => void;
    onItemProgress?: (index: number, result: GenerationResult) => void;
  };
  private readonly minUpdateInterval: number; // Minimum milliseconds between progress updates

  constructor(
    callbacks: BatchGenerationOptions,
    minUpdateInterval: number = 100 // Default: update at most every 100ms
  ) {
    this.callbacks = {
      onProgress: callbacks.onProgress,
      onItemProgress: callbacks.onItemProgress,
    };
    this.minUpdateInterval = minUpdateInterval;
  }

  /**
   * Initialize progress tracking
   */
  initialize(total: number): void {
    this.state = {
      completed: 0,
      total,
      lastProgressUpdate: Date.now(),
    };
  }

  /**
   * Report item completion
   */
  reportItemComplete(index: number, result: GenerationResult): void {
    this.state.completed++;
    
    // Call item progress callback immediately
    if (this.callbacks.onItemProgress) {
      this.callbacks.onItemProgress(index, result);
    }

    // Throttle overall progress updates
    this.updateProgressIfNeeded();
  }

  /**
   * Update progress if enough time has passed
   */
  private updateProgressIfNeeded(): void {
    const now = Date.now();
    const timeSinceLastUpdate = now - this.state.lastProgressUpdate;

    if (timeSinceLastUpdate >= this.minUpdateInterval && this.callbacks.onProgress) {
      this.callbacks.onProgress(this.state.completed, this.state.total);
      this.state.lastProgressUpdate = now;
    }
  }

  /**
   * Force immediate progress update
   */
  forceUpdate(): void {
    if (this.callbacks.onProgress) {
      this.callbacks.onProgress(this.state.completed, this.state.total);
      this.state.lastProgressUpdate = Date.now();
    }
  }

  /**
   * Get current progress
   */
  getProgress(): { completed: number; total: number } {
    return {
      completed: this.state.completed,
      total: this.state.total,
    };
  }

  /**
   * Reset progress state
   */
  reset(): void {
    this.state = {
      completed: 0,
      total: 0,
      lastProgressUpdate: 0,
    };
  }
}

/**
 * Create a progress coordinator from batch options
 */
export function createProgressCoordinator(
  options: BatchGenerationOptions,
  minUpdateInterval?: number
): ProgressCoordinator {
  return new ProgressCoordinator(options, minUpdateInterval);
}

/**
 * Wrap progress callbacks to prevent duplication
 * Returns a new coordinator that can be used in place of raw callbacks
 */
export function wrapProgressCallbacks(
  options: BatchGenerationOptions
): BatchGenerationOptions & { coordinator: ProgressCoordinator } {
  const coordinator = createProgressCoordinator(options);
  
  return {
    ...options,
    coordinator,
    onProgress: (completed: number, total: number) => {
      coordinator.initialize(total);
      coordinator.forceUpdate();
    },
    onItemProgress: (index: number, result: GenerationResult) => {
      coordinator.reportItemComplete(index, result);
    },
  };
}

/**
 * Merge multiple progress callbacks
 * Useful when multiple systems need progress updates
 */
export function mergeProgressCallbacks(
  ...callbacks: Array<BatchGenerationOptions | undefined>
): BatchGenerationOptions {
  const merged: BatchGenerationOptions = {};

  // Merge onProgress callbacks (call all)
  const onProgressCallbacks: Array<(completed: number, total: number) => void> = [];
  for (const cb of callbacks) {
    if (cb?.onProgress) {
      onProgressCallbacks.push(cb.onProgress);
    }
  }
  if (onProgressCallbacks.length > 0) {
    merged.onProgress = (completed: number, total: number) => {
      for (const callback of onProgressCallbacks) {
        callback(completed, total);
      }
    };
  }

  // Merge onItemProgress callbacks (call all)
  const onItemProgressCallbacks: Array<(index: number, result: GenerationResult) => void> = [];
  for (const cb of callbacks) {
    if (cb?.onItemProgress) {
      onItemProgressCallbacks.push(cb.onItemProgress);
    }
  }
  if (onItemProgressCallbacks.length > 0) {
    merged.onItemProgress = (index: number, result: GenerationResult) => {
      for (const callback of onItemProgressCallbacks) {
        callback(index, result);
      }
    };
  }

  return merged;
}
