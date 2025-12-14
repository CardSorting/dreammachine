/**
 * Job Timeout Utilities
 * Provides timeout guarantees for long-running jobs
 * Ensures jobs complete or fail within a specified time
 * 
 * @module services/shared/resilience/JobTimeout
 */

import { loggers } from '../logging';

const logger = loggers.imageGeneration;

/**
 * Timeout error class
 */
export class JobTimeoutError extends Error {
  constructor(
    message: string,
    public readonly jobId: string,
    public readonly timeoutMs: number
  ) {
    super(message);
    this.name = 'JobTimeoutError';
  }
}

/**
 * Create an AbortController that times out after specified duration
 */
export function createTimeoutController(timeoutMs: number): {
  controller: AbortController;
  cleanup: () => void;
} {
  const controller = new AbortController();
  
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  
  const cleanup = () => {
    clearTimeout(timeoutId);
  };
  
  return { controller, cleanup };
}

/**
 * Execute a function with timeout guarantee
 * Uses AbortSignal to allow the function to clean up gracefully
 */
export async function withJobTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  options: {
    timeoutMs: number;
    jobId: string;
    onTimeout?: () => void;
  }
): Promise<T> {
  const { timeoutMs, jobId, onTimeout } = options;
  const { controller, cleanup } = createTimeoutController(timeoutMs);
  
  try {
    // Race between the function and a timeout promise
    const result = await Promise.race([
      fn(controller.signal),
      new Promise<never>((_, reject) => {
        const checkInterval = setInterval(() => {
          if (controller.signal.aborted) {
            clearInterval(checkInterval);
            onTimeout?.();
            reject(new JobTimeoutError(
              `Job ${jobId} timed out after ${timeoutMs}ms`,
              jobId,
              timeoutMs
            ));
          }
        }, 100);
        
        // Clean up interval when timeout is reached
        setTimeout(() => {
          clearInterval(checkInterval);
        }, timeoutMs + 1000);
      }),
    ]);
    
    return result;
  } finally {
    cleanup();
  }
}

/**
 * Execute a function with timeout and fallback
 * If timeout occurs, returns the fallback value instead of throwing
 */
export async function withJobTimeoutOrFallback<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  options: {
    timeoutMs: number;
    jobId: string;
    fallback: T;
    onTimeout?: () => void;
  }
): Promise<T> {
  try {
    return await withJobTimeout(fn, {
      timeoutMs: options.timeoutMs,
      jobId: options.jobId,
      onTimeout: options.onTimeout,
    });
  } catch (error) {
    if (error instanceof JobTimeoutError) {
      logger.warn(`Job timeout - using fallback`, {
        jobId: options.jobId,
        timeoutMs: options.timeoutMs,
      });
      return options.fallback;
    }
    throw error;
  }
}

/**
 * Deadline helper - calculates remaining time until deadline
 */
export class JobDeadline {
  private readonly startTime: number;
  private readonly deadlineMs: number;
  
  constructor(timeoutMs: number) {
    this.startTime = Date.now();
    this.deadlineMs = timeoutMs;
  }
  
  /**
   * Check if deadline has passed
   */
  isExpired(): boolean {
    return this.remaining() <= 0;
  }
  
  /**
   * Get remaining time in ms
   */
  remaining(): number {
    return Math.max(0, this.deadlineMs - this.elapsed());
  }
  
  /**
   * Get elapsed time in ms
   */
  elapsed(): number {
    return Date.now() - this.startTime;
  }
  
  /**
   * Throw if deadline has passed
   */
  check(jobId: string): void {
    if (this.isExpired()) {
      throw new JobTimeoutError(
        `Job ${jobId} deadline exceeded after ${this.elapsed()}ms`,
        jobId,
        this.deadlineMs
      );
    }
  }
}
