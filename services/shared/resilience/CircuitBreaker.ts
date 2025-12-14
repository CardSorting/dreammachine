/**
 * Circuit Breaker Pattern
 * Prevents cascading failures by stopping requests when failure rate is high
 * Implements the circuit breaker pattern with three states: CLOSED, OPEN, HALF_OPEN
 * 
 * @module services/shared/resilience/CircuitBreaker
 */

import { loggers } from '../logging';

const logger = loggers.imageGeneration;

/**
 * Circuit breaker states
 */
export enum CircuitState {
  /** Normal operation - requests flow through */
  CLOSED = 'CLOSED',
  /** Circuit is open - requests are rejected immediately */
  OPEN = 'OPEN',
  /** Testing if service has recovered */
  HALF_OPEN = 'HALF_OPEN',
}

/**
 * Circuit breaker configuration
 */
export interface CircuitBreakerConfig {
  /** Failure threshold percentage to trip circuit (0-100) */
  failureThreshold: number;
  /** Minimum number of requests before evaluating threshold */
  minimumRequests: number;
  /** Time in ms before attempting to close circuit */
  resetTimeout: number;
  /** Number of successful requests in half-open to close circuit */
  successThreshold: number;
  /** Time window in ms to track failures */
  windowSize: number;
}

/**
 * Default circuit breaker configuration
 */
const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 50, // 50% failure rate
  minimumRequests: 5, // Need at least 5 requests
  resetTimeout: 30000, // 30 seconds
  successThreshold: 3, // 3 successful requests to close
  windowSize: 60000, // 1 minute window
};

/**
 * Request result for tracking
 */
interface RequestResult {
  timestamp: number;
  success: boolean;
}

/**
 * Circuit Breaker
 * Provides failure isolation for external service calls
 */
export class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED;
  private results: RequestResult[] = [];
  private lastFailureTime: number | null = null;
  private halfOpenSuccesses = 0;
  private readonly config: CircuitBreakerConfig;
  private readonly name: string;

  constructor(name: string, config: Partial<CircuitBreakerConfig> = {}) {
    this.name = name;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Get current circuit state
   */
  getState(): CircuitState {
    this.evaluateState();
    return this.state;
  }

  /**
   * Check if request should be allowed
   */
  canExecute(): boolean {
    this.evaluateState();
    
    if (this.state === CircuitState.OPEN) {
      logger.warn(`Circuit breaker OPEN - rejecting request`, { circuitName: this.name });
      return false;
    }
    
    return true;
  }

  /**
   * Record a successful request
   */
  recordSuccess(): void {
    this.results.push({ timestamp: Date.now(), success: true });
    this.cleanOldResults();
    
    if (this.state === CircuitState.HALF_OPEN) {
      this.halfOpenSuccesses++;
      
      if (this.halfOpenSuccesses >= this.config.successThreshold) {
        this.transitionTo(CircuitState.CLOSED);
        logger.info(`Circuit breaker CLOSED - service recovered`, { circuitName: this.name });
      }
    }
  }

  /**
   * Record a failed request
   */
  recordFailure(): void {
    this.results.push({ timestamp: Date.now(), success: false });
    this.lastFailureTime = Date.now();
    this.cleanOldResults();
    
    if (this.state === CircuitState.HALF_OPEN) {
      // Failure in half-open immediately opens circuit
      this.transitionTo(CircuitState.OPEN);
      logger.warn(`Circuit breaker OPEN - failure in half-open state`, { circuitName: this.name });
      return;
    }
    
    // Check if we should trip the circuit
    if (this.shouldTrip()) {
      this.transitionTo(CircuitState.OPEN);
      logger.error(`Circuit breaker OPEN - failure threshold exceeded`, null, {
        circuitName: this.name,
        failureRate: this.getFailureRate(),
        threshold: this.config.failureThreshold,
      });
    }
  }

  /**
   * Execute a function with circuit breaker protection
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.canExecute()) {
      throw new Error(`Circuit breaker is OPEN for ${this.name}`);
    }
    
    try {
      const result = await fn();
      this.recordSuccess();
      return result;
    } catch (error) {
      this.recordFailure();
      throw error;
    }
  }

  /**
   * Get current failure rate (0-100)
   */
  getFailureRate(): number {
    this.cleanOldResults();
    
    if (this.results.length === 0) {
      return 0;
    }
    
    const failures = this.results.filter(r => !r.success).length;
    return (failures / this.results.length) * 100;
  }

  /**
   * Get circuit breaker statistics
   */
  getStats(): {
    state: CircuitState;
    failureRate: number;
    totalRequests: number;
    successCount: number;
    failureCount: number;
    lastFailureTime: number | null;
  } {
    this.cleanOldResults();
    
    const successCount = this.results.filter(r => r.success).length;
    const failureCount = this.results.filter(r => !r.success).length;
    
    return {
      state: this.getState(),
      failureRate: this.getFailureRate(),
      totalRequests: this.results.length,
      successCount,
      failureCount,
      lastFailureTime: this.lastFailureTime,
    };
  }

  /**
   * Force reset the circuit breaker
   */
  reset(): void {
    this.state = CircuitState.CLOSED;
    this.results = [];
    this.lastFailureTime = null;
    this.halfOpenSuccesses = 0;
    logger.info(`Circuit breaker reset`, { circuitName: this.name });
  }

  /**
   * Evaluate and update state based on timing
   */
  private evaluateState(): void {
    if (this.state === CircuitState.OPEN && this.lastFailureTime) {
      const timeSinceFailure = Date.now() - this.lastFailureTime;
      
      if (timeSinceFailure >= this.config.resetTimeout) {
        this.transitionTo(CircuitState.HALF_OPEN);
        logger.info(`Circuit breaker HALF_OPEN - testing recovery`, { circuitName: this.name });
      }
    }
  }

  /**
   * Transition to a new state
   */
  private transitionTo(newState: CircuitState): void {
    this.state = newState;
    
    if (newState === CircuitState.HALF_OPEN) {
      this.halfOpenSuccesses = 0;
    }
    
    if (newState === CircuitState.CLOSED) {
      this.halfOpenSuccesses = 0;
      // Keep some history for gradual recovery
      this.results = this.results.slice(-10);
    }
  }

  /**
   * Check if circuit should trip
   */
  private shouldTrip(): boolean {
    if (this.results.length < this.config.minimumRequests) {
      return false;
    }
    
    return this.getFailureRate() >= this.config.failureThreshold;
  }

  /**
   * Clean old results outside the window
   */
  private cleanOldResults(): void {
    const cutoff = Date.now() - this.config.windowSize;
    this.results = this.results.filter(r => r.timestamp > cutoff);
  }
}

// Global circuit breaker instances for different services
const circuitBreakers = new Map<string, CircuitBreaker>();

/**
 * Get or create a circuit breaker for a service
 */
export function getCircuitBreaker(
  name: string,
  config?: Partial<CircuitBreakerConfig>
): CircuitBreaker {
  if (!circuitBreakers.has(name)) {
    circuitBreakers.set(name, new CircuitBreaker(name, config));
  }
  return circuitBreakers.get(name)!;
}

/**
 * Pre-configured circuit breaker for Replicate API
 */
export function getReplicateCircuitBreaker(): CircuitBreaker {
  return getCircuitBreaker('replicate', {
    failureThreshold: 40, // 40% failure rate trips circuit
    minimumRequests: 3, // Need at least 3 requests
    resetTimeout: 60000, // 1 minute before retry
    successThreshold: 2, // 2 successes to close
    windowSize: 120000, // 2 minute window
  });
}

/**
 * Pre-configured circuit breaker for Supabase Storage
 */
export function getStorageCircuitBreaker(): CircuitBreaker {
  return getCircuitBreaker('supabase-storage', {
    failureThreshold: 50,
    minimumRequests: 5,
    resetTimeout: 30000,
    successThreshold: 3,
    windowSize: 60000,
  });
}
