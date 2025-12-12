import type { JobsOptions, WorkerOptions, QueueOptions } from 'bullmq';
import { redisConfig } from '../redis/config';

/**
 * Native BullMQ cleanup policy helpers
 * Uses BullMQ's native removeOnComplete and removeOnFail types directly
 */
export const CleanupPolicies = {
  /**
   * Keep completed jobs for 24 hours, max 1000 jobs
   */
  default: (): JobsOptions['removeOnComplete'] => ({
    age: 24 * 60 * 60, // 24 hours in seconds
    count: 1000,
  }),

  /**
   * Aggressive cleanup: 1 hour, max 100 jobs
   */
  aggressive: (): JobsOptions['removeOnComplete'] => ({
    age: 60 * 60, // 1 hour in seconds
    count: 100,
  }),

  /**
   * Conservative cleanup: 7 days, max 5000 jobs
   */
  conservative: (): JobsOptions['removeOnComplete'] => ({
    age: 7 * 24 * 60 * 60, // 7 days in seconds
    count: 5000,
  }),

  /**
   * No cleanup - keep all jobs
   */
  none: (): false => false,
} as const;

/**
 * Queue configuration interface
 * Uses native BullMQ QueueOptions directly
 */
export interface QueueConfig {
  /**
   * Native BullMQ queue options
   */
  queueOptions?: Partial<QueueOptions>;
  
  /**
   * Default job options for this queue
   */
  defaultJobOptions: JobsOptions;
}

/**
 * Worker configuration type
 * Uses native BullMQ WorkerOptions directly - no custom abstraction needed
 */
export type WorkerConfig = Partial<WorkerOptions>;

/**
 * Default job options for story generation queue
 * Uses native BullMQ JobsOptions directly
 */
export const defaultStoryJobOptions: JobsOptions = {
  // Native BullMQ retry configuration
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  
  // Remove completed jobs after 24 hours (native BullMQ cleanup)
  removeOnComplete: CleanupPolicies.default(),
  
  // Remove failed jobs after 7 days (native BullMQ cleanup)
  removeOnFail: {
    age: 7 * 24 * 60 * 60, // 7 days in seconds
  },
};

/**
 * Default worker configuration for story generation
 * Uses native BullMQ WorkerOptions directly
 */
export const defaultStoryWorkerConfig: Partial<WorkerOptions> = {
  concurrency: redisConfig.workerConcurrency,
  
  // Native BullMQ stalled job handling
  maxStalledCount: 2,
  stalledInterval: 30 * 1000, // Check for stalled jobs every 30 seconds
  
  // Lock duration (how long a job is locked while processing)
  // This should be longer than the expected job processing time
  lockDuration: 30 * 60 * 1000, // 30 minutes
  
  // Native BullMQ cleanup options
  // Note: Job timeout is handled at the job level via JobsOptions or in the processor
  // Note: WorkerOptions.removeOnComplete accepts same type as JobsOptions
  removeOnComplete: CleanupPolicies.default() as WorkerOptions['removeOnComplete'],
  removeOnFail: {
    age: 7 * 24 * 60 * 60, // 7 days in seconds
  } as WorkerOptions['removeOnFail'],
};

/**
 * Default job options for image generation queue
 * Image generation is fast (~1s per image) but needs rate limiting
 */
export const defaultImageGenerationJobOptions: JobsOptions = {
  // Native BullMQ retry configuration
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000, // Start with 2s delay
  },
  
  // Remove completed jobs after 24 hours (native BullMQ cleanup)
  removeOnComplete: CleanupPolicies.default(),
  
  // Remove failed jobs after 7 days (native BullMQ cleanup)
  removeOnFail: {
    age: 7 * 24 * 60 * 60, // 7 days in seconds
  },
  
  // Note: Job timeout is handled at the processor level, not in JobsOptions
  // BullMQ doesn't support timeout in JobsOptions - use processor-level timeout instead
};

/**
 * Default worker configuration for image generation
 * Higher concurrency since image generation is fast and I/O bound
 */
export const defaultImageGenerationWorkerConfig: Partial<WorkerOptions> = {
  // Higher concurrency for image generation (3-6 concurrent requests)
  // Replicate API can handle multiple requests, but we need to respect rate limits
  concurrency: Math.min(6, redisConfig.workerConcurrency || 5),
  
  // Native BullMQ stalled job handling
  maxStalledCount: 2,
  stalledInterval: 30 * 1000, // Check for stalled jobs every 30 seconds
  
  // Lock duration (how long a job is locked while processing)
  // Image generation is fast (~1s), but allow up to 5 minutes for safety
  lockDuration: 5 * 60 * 1000, // 5 minutes
  
  // Native BullMQ cleanup options
  removeOnComplete: CleanupPolicies.default() as WorkerOptions['removeOnComplete'],
  removeOnFail: {
    age: 7 * 24 * 60 * 60, // 7 days in seconds
  } as WorkerOptions['removeOnFail'],
};

/**
 * Default job options for word timing queue
 * Word timing uses Deepgram API with medium duration (30s-5min)
 */
export const defaultWordTimingJobOptions: JobsOptions = {
  // Native BullMQ retry configuration
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  
  // Remove completed jobs after 24 hours (native BullMQ cleanup)
  removeOnComplete: CleanupPolicies.default(),
  
  // Remove failed jobs after 7 days (native BullMQ cleanup)
  removeOnFail: {
    age: 7 * 24 * 60 * 60, // 7 days in seconds
  },
};

/**
 * Default worker configuration for word timing
 * Lower concurrency due to Deepgram API rate limits
 */
export const defaultWordTimingWorkerConfig: Partial<WorkerOptions> = {
  // Lower concurrency for word timing (Deepgram API rate limits)
  concurrency: 2,
  
  // Native BullMQ stalled job handling
  maxStalledCount: 2,
  stalledInterval: 30 * 1000, // Check for stalled jobs every 30 seconds
  
  // Lock duration (how long a job is locked while processing)
  // Word timing can take 30s-5min, allow up to 10 minutes for safety
  lockDuration: 10 * 60 * 1000, // 10 minutes
  
  // Native BullMQ cleanup options
  removeOnComplete: CleanupPolicies.default() as WorkerOptions['removeOnComplete'],
  removeOnFail: {
    age: 7 * 24 * 60 * 60, // 7 days in seconds
  } as WorkerOptions['removeOnFail'],
};

/**
 * Queue configuration registry
 * Maps queue names to their configurations using native BullMQ types
 */
export const queueConfigs: Record<string, QueueConfig> = {
  'story-generation': {
    defaultJobOptions: defaultStoryJobOptions,
  },
  'image-generation': {
    defaultJobOptions: defaultImageGenerationJobOptions,
  },
  'word-timing': {
    defaultJobOptions: defaultWordTimingJobOptions,
  },
};

/**
 * Worker configuration registry
 * Maps queue names to their worker configurations using native BullMQ WorkerOptions
 */
export const workerConfigs: Record<string, WorkerConfig> = {
  'story-generation': defaultStoryWorkerConfig,
  'image-generation': defaultImageGenerationWorkerConfig,
  'word-timing': defaultWordTimingWorkerConfig,
};

/**
 * Get queue configuration by name
 * Returns native BullMQ configuration
 */
export function getQueueConfig(queueName: string): QueueConfig {
  return queueConfigs[queueName] ?? {
    defaultJobOptions: {
      // Native BullMQ retry configuration
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: CleanupPolicies.default(),
      removeOnFail: CleanupPolicies.conservative(),
    },
  };
}

/**
 * Get worker configuration by name
 * Returns native BullMQ WorkerOptions directly
 */
export function getWorkerConfig(queueName: string): WorkerConfig {
  return workerConfigs[queueName] ?? {
    concurrency: redisConfig.workerConcurrency,
    maxStalledCount: 2,
    stalledInterval: 30 * 1000,
    // Note: Job timeout should be handled in the processor itself using AbortController
    lockDuration: 30 * 60 * 1000, // 30 minutes default
    removeOnComplete: CleanupPolicies.default(),
    removeOnFail: CleanupPolicies.conservative(),
  };
}

/**
 * Convert worker config to BullMQ WorkerOptions
 * Since config is already WorkerOptions, this is a simple pass-through
 */
export function workerConfigToOptions(
  config: WorkerConfig,
  _queueName?: string
): Partial<WorkerOptions> {
  return config;
}

