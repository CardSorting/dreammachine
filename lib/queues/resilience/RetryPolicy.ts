/**
 * Retry Policy
 * 
 * Configurable retry policies for queue operations
 * Implements exponential backoff and jitter
 * 
 * @module lib/queues/resilience/RetryPolicy
 */

/**
 * Retry policy configuration
 */
export interface RetryPolicyConfig {
  /**
   * Maximum number of retry attempts
   */
  readonly maxAttempts: number;

  /**
   * Initial delay in milliseconds
   */
  readonly initialDelayMs: number;

  /**
   * Maximum delay in milliseconds
   */
  readonly maxDelayMs: number;

  /**
   * Backoff multiplier
   */
  readonly backoffMultiplier: number;

  /**
   * Whether to use jitter (randomization) to prevent thundering herd
   */
  readonly useJitter: boolean;

  /**
   * Jitter percentage (0-1)
   */
  readonly jitterFactor: number;
}

/**
 * Default retry policy configuration
 */
export const DEFAULT_RETRY_POLICY: RetryPolicyConfig = {
  maxAttempts: 3,
  initialDelayMs: 1000,
  maxDelayMs: 30000,
  backoffMultiplier: 2,
  useJitter: true,
  jitterFactor: 0.1,
} as const;

/**
 * Retry policy implementation
 */
export class RetryPolicy {
  constructor(private readonly config: RetryPolicyConfig = DEFAULT_RETRY_POLICY) {}

  /**
   * Calculate delay for a given attempt number
   * 
   * @param attempt - Current attempt number (0-indexed)
   * @returns Delay in milliseconds
   */
  calculateDelay(attempt: number): number {
    const exponentialDelay = Math.min(
      this.config.initialDelayMs * Math.pow(this.config.backoffMultiplier, attempt),
      this.config.maxDelayMs
    );

    if (!this.config.useJitter) {
      return exponentialDelay;
    }

    // Add jitter to prevent thundering herd
    const jitter = exponentialDelay * this.config.jitterFactor * (Math.random() * 2 - 1);
    return Math.max(0, exponentialDelay + jitter);
  }

  /**
   * Check if operation should be retried
   * 
   * @param attempt - Current attempt number (0-indexed)
   * @returns True if should retry
   */
  shouldRetry(attempt: number): boolean {
    return attempt < this.config.maxAttempts;
  }

  /**
   * Execute a function with retry logic
   * 
   * @param fn - Function to execute
   * @param isRetryable - Function to determine if error is retryable
   * @returns Result of function execution
   */
  async execute<T>(
    fn: () => Promise<T>,
    isRetryable: (error: Error) => boolean = () => true
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.config.maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Check if error is retryable
        if (!isRetryable(lastError)) {
          throw lastError;
        }

        // Check if we should retry
        if (!this.shouldRetry(attempt)) {
          throw lastError;
        }

        // Calculate delay and wait
        const delay = this.calculateDelay(attempt);
        if (delay > 0) {
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError || new Error('Retry exhausted');
  }
}

/**
 * Create a retry policy with custom configuration
 */
export function createRetryPolicy(config: Partial<RetryPolicyConfig>): RetryPolicy {
  return new RetryPolicy({ ...DEFAULT_RETRY_POLICY, ...config });
}
