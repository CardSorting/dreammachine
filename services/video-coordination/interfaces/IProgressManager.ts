/**
 * Unified Progress Manager Interface
 * Replaces all progress systems with a single unified interface
 */

/**
 * Unified progress callback type
 * Supports all progress callback patterns (0-1, 0-100, item-based, etc.)
 */
export type UnifiedProgressCallback = (progress: number) => void;

/**
 * Batch progress callback for multiple items
 */
export type BatchProgressCallback = (completed: number, total: number) => void;

/**
 * Item progress callback for batch operations
 */
export type ItemProgressCallback<T = unknown> = (index: number, result: T) => void;

/**
 * Progress range configuration
 */
export interface ProgressRange {
  start: number;
  end: number;
}

/**
 * Progress phase configuration
 */
export interface ProgressPhaseConfig {
  name: string;
  range: ProgressRange;
}

/**
 * Unified progress manager interface
 * Replaces: ProgressManager, ProgressMapper, ProgressCoordinator, VideoProgressService, FrameExtractionProgressReporter
 */
export interface IProgressManager {
  /**
   * Update progress within current range (0-1)
   */
  update(progress: number): void;

  /**
   * Set progress to specific percentage (absolute)
   */
  set(percent: number): void;

  /**
   * Get current progress
   */
  get(): number;

  /**
   * Reset progress to start
   */
  reset(): void;

  /**
   * Complete progress (set to end)
   */
  complete(): void;

  /**
   * Map phase progress to overall progress
   */
  mapPhaseProgress(phase: string, phaseProgress: number): void;

  /**
   * Set phase start
   */
  setPhaseStart(phase: string): void;

  /**
   * Set phase end
   */
  setPhaseEnd(phase: string): void;

  /**
   * Create phase callback
   */
  createPhaseCallback(phase: string): (progress: number) => void;
}
