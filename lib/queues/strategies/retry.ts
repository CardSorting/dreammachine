import type { JobsOptions } from 'bullmq';

/**
 * Retry strategy types
 */
export type RetryStrategyType = 'exponential' | 'fixed' | 'linear' | 'custom';

/**
 * Base retry configuration
 */
export interface BaseRetryConfig {
  /**
   * Number of retry attempts
   */
  attempts: number;

  /**
   * Initial delay in milliseconds
   */
  delay: number;
}

/**
 * Exponential backoff retry configuration
 */
export interface ExponentialRetryConfig extends BaseRetryConfig {
  type: 'exponential';
  /**
   * Maximum delay in milliseconds
   */
  maxDelay?: number;
}

/**
 * Fixed delay retry configuration
 */
export interface FixedRetryConfig extends BaseRetryConfig {
  type: 'fixed';
}

/**
 * Linear backoff retry configuration
 */
export interface LinearRetryConfig extends BaseRetryConfig {
  type: 'linear';
  /**
   * Increment per retry in milliseconds
   */
  increment?: number;
  /**
   * Maximum delay in milliseconds
   */
  maxDelay?: number;
}

/**
 * Custom retry configuration
 */
export interface CustomRetryConfig {
  type: 'custom';
  attempts: number;
  /**
   * Custom delay function: (attemptNumber) => delayInMs
   */
  delayFn: (attempt: number) => number;
}

/**
 * Union type for all retry configurations
 */
export type RetryConfig =
  | ExponentialRetryConfig
  | FixedRetryConfig
  | LinearRetryConfig
  | CustomRetryConfig;

/**
 * Convert retry configuration to BullMQ job options
 */
export function retryConfigToJobOptions(config: RetryConfig): Pick<JobsOptions, 'attempts' | 'backoff'> {
  const { attempts } = config;

  switch (config.type) {
    case 'exponential':
      return {
        attempts,
        backoff: {
          type: 'exponential',
          delay: config.delay,
        },
      };

    case 'fixed':
      return {
        attempts,
        backoff: {
          type: 'fixed',
          delay: config.delay,
        },
      };

    case 'linear': {
      const increment = config.increment ?? config.delay;
      const maxDelay = config.maxDelay ?? Infinity;

      return {
        attempts,
        backoff: {
          type: 'custom',
          delay: (attempt: number) => {
            const delay = config.delay + (attempt - 1) * increment;
            return Math.min(delay, maxDelay);
          },
        },
      };
    }

    case 'custom':
      return {
        attempts,
        backoff: {
          type: 'custom',
          delay: config.delayFn,
        },
      };

    default:
      // Fallback to exponential
      return {
        attempts,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      };
  }
}

/**
 * Predefined retry strategies
 */
export const RetryStrategies = {
  /**
   * Default exponential backoff strategy
   * 3 attempts, starting at 2s, doubling each time
   */
  default: (): RetryConfig => ({
    type: 'exponential',
    attempts: 3,
    delay: 2000,
  }),

  /**
   * Aggressive retry strategy for critical jobs
   * 5 attempts, starting at 1s, max 30s
   */
  aggressive: (): RetryConfig => ({
    type: 'exponential',
    attempts: 5,
    delay: 1000,
    maxDelay: 30000,
  }),

  /**
   * Conservative retry strategy for non-critical jobs
   * 2 attempts, starting at 5s
   */
  conservative: (): RetryConfig => ({
    type: 'exponential',
    attempts: 2,
    delay: 5000,
  }),

  /**
   * Fixed delay strategy
   * 3 attempts, 3s delay between each
   */
  fixed: (delay: number = 3000): RetryConfig => ({
    type: 'fixed',
    attempts: 3,
    delay,
  }),

  /**
   * Linear backoff strategy
   * 3 attempts, starting at 1s, incrementing by 1s each time
   */
  linear: (initialDelay: number = 1000, increment: number = 1000): RetryConfig => ({
    type: 'linear',
    attempts: 3,
    delay: initialDelay,
    increment,
  }),

  /**
   * No retry strategy
   */
  none: (): RetryConfig => ({
    type: 'fixed',
    attempts: 1,
    delay: 0,
  }),
} as const;

