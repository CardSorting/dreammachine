/**
 * Upload Progress Service
 * Handles progress reporting for upload operations
 * 
 * @module services/shared/storage/upload/UploadProgressService
 */

import type { ProgressReporter } from './interfaces';
import { UploadStage } from './interfaces';
import { loggers } from '../../logging';

const logger = loggers.storage;

/**
 * No-op progress reporter
 */
class NoOpProgressReporter implements ProgressReporter {
  update(_stage: UploadStage, _progress: number, _message?: string): void {
    // No-op
  }
  
  complete(_message?: string): void {
    // No-op
  }
  
  error(_error: Error | string): void {
    // No-op
  }
}

/**
 * Logging progress reporter
 * Logs progress updates for debugging
 */
class LoggingProgressReporter implements ProgressReporter {
  update(stage: UploadStage, progress: number, message?: string): void {
    logger.debug('Upload progress', {
      stage,
      progress,
      message,
    });
  }
  
  complete(message?: string): void {
    logger.info('Upload complete', { message });
  }
  
  error(error: Error | string): void {
    const errorMessage = error instanceof Error ? error.message : error;
    logger.error('Upload error', error instanceof Error ? error : new Error(errorMessage));
  }
}

/**
 * Upload Progress Service
 * Manages progress reporting for upload operations
 */
export class UploadProgressService {
  /**
   * Create a no-op progress reporter
   */
  static createNoOp(): ProgressReporter {
    return new NoOpProgressReporter();
  }

  /**
   * Create a logging progress reporter
   */
  static createLogging(): ProgressReporter {
    return new LoggingProgressReporter();
  }

  /**
   * Create a progress reporter from callback
   */
  static createFromCallback(
    onUpdate?: (stage: UploadStage, progress: number, message?: string) => void,
    onComplete?: (message?: string) => void,
    onError?: (error: Error | string) => void
  ): ProgressReporter {
    return {
      update: (stage, progress, message) => {
        onUpdate?.(stage, progress, message);
      },
      complete: (message) => {
        onComplete?.(message);
      },
      error: (error) => {
        onError?.(error);
      },
    };
  }

  /**
   * Report progress for a stage
   */
  static reportProgress(
    reporter: ProgressReporter,
    stage: UploadStage,
    progress: number,
    message?: string
  ): void {
    try {
      reporter.update(stage, progress, message);
    } catch (error) {
      // Don't let progress reporting errors break the upload
      logger.warn('Progress reporting error', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Report completion
   */
  static reportComplete(reporter: ProgressReporter, message?: string): void {
    try {
      reporter.complete(message);
    } catch (error) {
      logger.warn('Progress completion reporting error', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Report error
   */
  static reportError(reporter: ProgressReporter, error: Error | string): void {
    try {
      reporter.error(error);
    } catch (reportError) {
      logger.warn('Progress error reporting failed', {
        error: reportError instanceof Error ? reportError.message : String(reportError),
      });
    }
  }
}
