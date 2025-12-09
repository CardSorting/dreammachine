import type { JobsOptions, WorkerOptions } from 'bullmq';
import { RetryStrategies, retryConfigToJobOptions, type RetryConfig } from './strategies/retry';
import { redisConfig } from '../redis/config';

/**
 * Cleanup policy configuration
 */
export interface CleanupPolicy {
  /**
   * Maximum age in seconds for completed jobs to keep
   */
  age?: number;
  /**
   * Maximum number of completed jobs to keep
   */
  count?: number;
}

/**
 * Default cleanup policies
 */
export const CleanupPolicies = {
  /**
   * Keep completed jobs for 24 hours, max 1000 jobs
   */
  default: (): CleanupPolicy => ({
    age: 24 * 60 * 60, // 24 hours
    count: 1000,
  }),

  /**
   * Aggressive cleanup: 1 hour, max 100 jobs
   */
  aggressive: (): CleanupPolicy => ({
    age: 60 * 60, // 1 hour
    count: 100,
  }),

  /**
   * Conservative cleanup: 7 days, max 5000 jobs
   */
  conservative: (): CleanupPolicy => ({
    age: 7 * 24 * 60 * 60, // 7 days
    count: 5000,
  }),

  /**
   * No cleanup
   */
  none: (): CleanupPolicy => ({}),
} as const;

/**
 * Queue configuration interface
 */
export interface QueueConfig {
  /**
   * Default job options for this queue
   */
  defaultJobOptions: JobsOptions;

  /**
   * Queue-specific settings
   */
  settings?: {
    /**
     * Maximum number of stalled jobs to process
     */
    maxStalledCount?: number;

    /**
     * Interval to check for stalled jobs (ms)
     */
    stalledInterval?: number;
  };
}

/**
 * Worker configuration interface
 */
export interface WorkerConfig {
  /**
   * Worker concurrency (number of jobs to process simultaneously)
   */
  concurrency: number;

  /**
   * Stalled jobs configuration
   */
  stalled?: {
    /**
     * Maximum number of times a job can be stalled before failing
     */
    maxStalledCount?: number;

    /**
     * Interval to check for stalled jobs (ms)
     */
    stalledInterval?: number;
  };

  /**
   * Lock duration (how long a job is locked while processing) in ms
   */
  lockDuration?: number;

  /**
   * Cleanup policies
   */
  cleanup?: {
    completed?: CleanupPolicy;
    failed?: CleanupPolicy;
  };
}

/**
 * Default job options for story generation queue
 */
export const defaultStoryJobOptions: JobsOptions = {
  ...retryConfigToJobOptions(RetryStrategies.default()),
  
  // Job timeout (30 minutes for long-running story generation)
  // Note: timeout is not a standard JobsOptions property, but may be used by custom processors
  // @ts-ignore - timeout is used by our custom job processing
  timeout: 30 * 60 * 1000,
  
  // Remove completed jobs after 24 hours
  removeOnComplete: {
    age: 24 * 60 * 60, // 24 hours in seconds
    count: 1000, // Keep last 1000 completed jobs
  },
  
  // Remove failed jobs after 7 days
  removeOnFail: {
    age: 7 * 24 * 60 * 60, // 7 days in seconds
  },
};

/**
 * Default worker configuration for story generation
 */
export const defaultStoryWorkerConfig: WorkerConfig = {
  concurrency: redisConfig.workerConcurrency,
  
  stalled: {
    maxStalledCount: 2,
    stalledInterval: 30 * 1000, // Check for stalled jobs every 30 seconds
  },
  
  // Lock duration (how long a job is locked while processing)
  lockDuration: 30 * 60 * 1000, // 30 minutes (matches job timeout)
  
  cleanup: {
    completed: CleanupPolicies.default(),
    failed: CleanupPolicies.conservative(),
  },
};

/**
 * Queue configuration registry
 * Maps queue names to their configurations
 */
export const queueConfigs: Record<string, QueueConfig> = {
  'story-generation': {
    defaultJobOptions: defaultStoryJobOptions,
    settings: {
      maxStalledCount: 2,
      stalledInterval: 30 * 1000,
    },
  },
};

/**
 * Worker configuration registry
 * Maps queue names to their worker configurations
 */
export const workerConfigs: Record<string, WorkerConfig> = {
  'story-generation': defaultStoryWorkerConfig,
};

/**
 * Get queue configuration by name
 */
export function getQueueConfig(queueName: string): QueueConfig {
  return queueConfigs[queueName] ?? {
    defaultJobOptions: {
      ...retryConfigToJobOptions(RetryStrategies.default()),
      removeOnComplete: CleanupPolicies.default(),
      removeOnFail: CleanupPolicies.conservative(),
    },
  };
}

/**
 * Get worker configuration by name
 */
export function getWorkerConfig(queueName: string): WorkerConfig {
  return workerConfigs[queueName] ?? {
    concurrency: redisConfig.workerConcurrency,
    stalled: {
      maxStalledCount: 2,
      stalledInterval: 30 * 1000,
    },
  };
}

/**
 * Convert worker config to BullMQ WorkerOptions
 */
export function workerConfigToOptions(
  config: WorkerConfig,
  queueName: string
): Partial<WorkerOptions> {
  return {
    concurrency: config.concurrency,
    maxStalledCount: config.stalled?.maxStalledCount ?? 2,
    stalledInterval: config.stalled?.stalledInterval ?? 30 * 1000,
    lockDuration: config.lockDuration,
    removeOnComplete: config.cleanup?.completed,
    removeOnFail: config.cleanup?.failed,
  };
}

