/**
 * Unified Progress Reporter Interface
 * Abstract interface for progress reporting across all contexts
 * 
 * @module services/shared/progress/UnifiedProgressReporter
 */

/**
 * Progress stage identifier
 */
export type ProgressStage = string;

/**
 * Progress reporter interface
 * Unified interface for reporting progress across queue jobs, client hooks, and server actions
 */
export interface IProgressReporter {
  /**
   * Update progress
   * 
   * @param stage - Progress stage identifier
   * @param progress - Progress value (0-100)
   * @param message - Optional progress message
   */
  update(stage: ProgressStage, progress: number, message?: string): void;

  /**
   * Mark progress as complete
   * 
   * @param message - Optional completion message
   */
  complete(message?: string): void;

  /**
   * Report an error
   * 
   * @param error - Error message or Error object
   */
  error(error: string | Error): void;
}

/**
 * Progress callback type for simple callback-based progress reporting
 */
export type ProgressCallback = (message: string, progress: number) => void;
