import type { JobsOptions } from 'bullmq';

/**
 * BullMQ native retry configuration
 * Directly maps to BullMQ's attempts and backoff options
 */
export interface RetryConfig {
  /**
   * Number of retry attempts
   */
  attempts: number;

  /**
   * Backoff configuration - uses BullMQ's native backoff types
   */
  backoff?: JobsOptions['backoff'];
}

/**
 * Predefined retry configurations using BullMQ's native backoff strategies
 */
export const RetryConfigs = {
  /**
   * Default exponential backoff strategy
   * 3 attempts, starting at 2s, doubling each time
   */
  default: (): RetryConfig => ({
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
  }),

  /**
   * Aggressive retry strategy for critical jobs
   * 5 attempts, starting at 1s, max 30s
   */
  aggressive: (): RetryConfig => ({
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
  }),

  /**
   * Conservative retry strategy for non-critical jobs
   * 2 attempts, starting at 5s
   */
  conservative: (): RetryConfig => ({
    attempts: 2,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
  }),

  /**
   * Fixed delay strategy
   * 3 attempts, 3s delay between each
   */
  fixed: (delay: number = 3000): RetryConfig => ({
    attempts: 3,
    backoff: {
      type: 'fixed',
      delay,
    },
  }),

  /**
   * Custom backoff function
   * Allows full control over retry delays
   */
  custom: (attempts: number, delayFn: (attemptsMade: number) => number): RetryConfig => ({
    attempts,
    backoff: {
      type: 'custom',
      delay: delayFn,
    },
  }),

  /**
   * No retry strategy
   */
  none: (): RetryConfig => ({
    attempts: 1,
  }),
} as const;

/**
 * Convert retry configuration to BullMQ job options
 * This is a simple pass-through since we're using native BullMQ types
 */
export function retryConfigToJobOptions(config: RetryConfig): Pick<JobsOptions, 'attempts' | 'backoff'> {
  return {
    attempts: config.attempts,
    backoff: config.backoff,
  };
}

