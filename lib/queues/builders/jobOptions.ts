import type { JobsOptions } from 'bullmq';

/**
 * Job options builder for creating consistent job configurations
 * Provides a fluent API for building native BullMQ job options
 * All methods use native BullMQ types directly
 */
export class JobOptionsBuilder {
  private options: Partial<JobsOptions> = {};

  /**
   * Set retry options using BullMQ's native types
   * Uses native BullMQ retry mechanism directly
   * 
   * @param attempts - Number of retry attempts
   * @param backoff - Native BullMQ backoff configuration (fixed, exponential, or custom)
   */
  withRetryOptions(attempts: number, backoff?: JobsOptions['backoff']): this {
    this.options.attempts = attempts;
    this.options.backoff = backoff;
    return this;
  }

  /**
   * Set priority (higher numbers = higher priority)
   */
  withPriority(priority: number): this {
    this.options.priority = priority;
    return this;
  }

  /**
   * Set delay before processing (in milliseconds)
   */
  withDelay(delay: number): this {
    this.options.delay = delay;
    return this;
  }

  /**
   * Set cleanup policy for completed jobs using native BullMQ type
   */
  withCompletedCleanup(policy: JobsOptions['removeOnComplete']): this {
    this.options.removeOnComplete = policy;
    return this;
  }

  /**
   * Set cleanup policy for failed jobs using native BullMQ type
   */
  withFailedCleanup(policy: JobsOptions['removeOnFail']): this {
    this.options.removeOnFail = policy;
    return this;
  }

  /**
   * Set job ID
   */
  withJobId(jobId: string): this {
    this.options.jobId = jobId;
    return this;
  }

  /**
   * Set repeat configuration
   */
  withRepeat(repeat: JobsOptions['repeat']): this {
    this.options.repeat = repeat;
    return this;
  }

  /**
   * Merge additional options
   */
  withOptions(options: Partial<JobsOptions>): this {
    this.options = { ...this.options, ...options };
    return this;
  }

  /**
   * Build the final job options
   */
  build(): JobsOptions {
    return { ...this.options } as JobsOptions;
  }

  /**
   * Create a new builder instance
   */
  static create(): JobOptionsBuilder {
    return new JobOptionsBuilder();
  }

  /**
   * Create a builder from existing options
   */
  static from(options: Partial<JobsOptions>): JobOptionsBuilder {
    const builder = new JobOptionsBuilder();
    builder.options = { ...options };
    return builder;
  }
}

/**
 * Helper function to create job options with a fluent API
 */
export function buildJobOptions(): JobOptionsBuilder {
  return JobOptionsBuilder.create();
}

