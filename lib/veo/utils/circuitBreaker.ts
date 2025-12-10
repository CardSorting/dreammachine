/**
 * Circuit breaker pattern for external API calls
 * Prevents cascading failures by opening the circuit after multiple failures
 */

import { VeoError } from '../errors';

interface CircuitBreakerState {
  state: 'closed' | 'open' | 'half-open';
  failures: number;
  nextAttempt: number;
}

/**
 * Circuit breaker for protecting external API calls
 */
export class CircuitBreaker {
  private state: CircuitBreakerState['state'] = 'closed';
  private failures = 0;
  private nextAttempt = 0;
  private readonly failureThreshold: number;
  private readonly resetTimeout: number;
  private readonly halfOpenMaxAttempts: number;
  private halfOpenAttempts = 0;

  constructor(
    failureThreshold: number = 5,
    resetTimeout: number = 60000, // 1 minute
    halfOpenMaxAttempts: number = 1
  ) {
    this.failureThreshold = failureThreshold;
    this.resetTimeout = resetTimeout;
    this.halfOpenMaxAttempts = halfOpenMaxAttempts;
  }

  /**
   * Execute a function with circuit breaker protection
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() < this.nextAttempt) {
        throw new VeoError(
          'Circuit breaker is open. Please try again later.',
          'CIRCUIT_BREAKER_OPEN'
        );
      }
      // Try half-open state
      this.state = 'half-open';
      this.halfOpenAttempts = 0;
    }
    
    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  /**
   * Handle successful execution
   */
  private onSuccess(): void {
    this.failures = 0;
    this.halfOpenAttempts = 0;
    this.state = 'closed';
  }

  /**
   * Handle failed execution
   */
  private onFailure(): void {
    this.failures++;
    this.halfOpenAttempts++;
    
    if (this.state === 'half-open') {
      // If half-open attempt fails, go back to open
      if (this.halfOpenAttempts >= this.halfOpenMaxAttempts) {
        this.state = 'open';
        this.nextAttempt = Date.now() + this.resetTimeout;
      }
    } else if (this.failures >= this.failureThreshold) {
      // Open circuit after threshold failures
      this.state = 'open';
      this.nextAttempt = Date.now() + this.resetTimeout;
    }
  }

  /**
   * Get current circuit breaker state
   */
  getState(): CircuitBreakerState {
    return {
      state: this.state,
      failures: this.failures,
      nextAttempt: this.nextAttempt,
    };
  }

  /**
   * Reset circuit breaker to closed state
   */
  reset(): void {
    this.state = 'closed';
    this.failures = 0;
    this.nextAttempt = 0;
    this.halfOpenAttempts = 0;
  }
}

/**
 * Circuit breaker instances by name (singleton pattern)
 */
const circuitBreakers = new Map<string, CircuitBreaker>();

/**
 * Get or create a circuit breaker instance
 */
export function getCircuitBreaker(name: string): CircuitBreaker {
  if (!circuitBreakers.has(name)) {
    circuitBreakers.set(name, new CircuitBreaker());
  }
  return circuitBreakers.get(name)!;
}

/**
 * Reset a circuit breaker by name
 */
export function resetCircuitBreaker(name: string): void {
  const breaker = circuitBreakers.get(name);
  if (breaker) {
    breaker.reset();
  }
}
