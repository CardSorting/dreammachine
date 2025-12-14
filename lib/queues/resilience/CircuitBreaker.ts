/**
 * Circuit Breaker
 * 
 * Implements circuit breaker pattern to prevent cascading failures
 * 
 * @module lib/queues/resilience/CircuitBreaker
 */

/**
 * Circuit breaker state
 */
export type CircuitState = 'closed' | 'open' | 'half-open';

/**
 * Circuit breaker configuration
 */
export interface CircuitBreakerConfig {
  /**
   * Failure threshold before opening circuit
   */
  readonly failureThreshold: number;

  /**
   * Time window in milliseconds for counting failures
   */
  readonly timeWindowMs: number;

  /**
   * Time in milliseconds before attempting to half-open circuit
   */
  readonly halfOpenTimeoutMs: number;

  /**
   * Function to determine if an error should be counted as a failure
   */
  readonly isFailure: (error: Error) => boolean;
}

/**
 * Default circuit breaker configuration
 */
export const DEFAULT_CIRCUIT_BREAKER_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 5,
  timeWindowMs: 60000, // 1 minute
  halfOpenTimeoutMs: 30000, // 30 seconds
  isFailure: () => true,
} as const;

/**
 * Circuit breaker implementation
 */
export class CircuitBreaker {
  private state: CircuitState = 'closed';
  private failures: number[] = [];
  private lastFailureTime: number | null = null;
  private nextAttemptTime: number | null = null;

  constructor(private readonly config: CircuitBreakerConfig = DEFAULT_CIRCUIT_BREAKER_CONFIG) {}

  /**
   * Get current circuit state
   */
  getState(): CircuitState {
    this.updateState();
    return this.state;
  }

  /**
   * Record a successful operation
   */
  recordSuccess(): void {
    if (this.state === 'half-open') {
      this.state = 'closed';
      this.failures = [];
      this.lastFailureTime = null;
      this.nextAttemptTime = null;
    } else if (this.state === 'closed') {
      // Clear old failures outside time window
      this.cleanOldFailures();
    }
  }

  /**
   * Record a failed operation
   */
  recordFailure(error: Error): void {
    if (!this.config.isFailure(error)) {
      return;
    }

    const now = Date.now();
    this.failures.push(now);
    this.lastFailureTime = now;

    // Clean old failures
    this.cleanOldFailures();

    // Check if we should open the circuit
    if (this.failures.length >= this.config.failureThreshold) {
      this.state = 'open';
      this.nextAttemptTime = now + this.config.halfOpenTimeoutMs;
    }
  }

  /**
   * Check if operation is allowed
   */
  isAllowed(): boolean {
    this.updateState();
    return this.state !== 'open';
  }

  /**
   * Execute a function with circuit breaker protection
   * 
   * @param fn - Function to execute
   * @returns Result of function execution
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.isAllowed()) {
      throw new Error('Circuit breaker is open');
    }

    try {
      const result = await fn();
      this.recordSuccess();
      return result;
    } catch (error) {
      this.recordFailure(error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  /**
   * Update circuit state based on time
   */
  private updateState(): void {
    const now = Date.now();

    if (this.state === 'open' && this.nextAttemptTime && now >= this.nextAttemptTime) {
      this.state = 'half-open';
      this.nextAttemptTime = null;
    }

    // Clean old failures
    this.cleanOldFailures();

    // Check if we should close the circuit
    if (this.state === 'open' && this.failures.length < this.config.failureThreshold) {
      this.state = 'closed';
      this.nextAttemptTime = null;
    }
  }

  /**
   * Remove failures outside the time window
   */
  private cleanOldFailures(): void {
    const now = Date.now();
    const cutoff = now - this.config.timeWindowMs;
    this.failures = this.failures.filter((time) => time > cutoff);
  }
}

/**
 * Create a circuit breaker with custom configuration
 */
export function createCircuitBreaker(
  config: Partial<CircuitBreakerConfig>
): CircuitBreaker {
  return new CircuitBreaker({ ...DEFAULT_CIRCUIT_BREAKER_CONFIG, ...config });
}
