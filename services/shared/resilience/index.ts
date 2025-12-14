/**
 * Resilience patterns and utilities
 * @module services/shared/resilience
 */

// Circuit Breaker
export {
  CircuitBreaker,
  CircuitState,
  getCircuitBreaker,
  getReplicateCircuitBreaker,
  getStorageCircuitBreaker,
  type CircuitBreakerConfig,
} from './CircuitBreaker';

// Job Timeout
export {
  JobTimeoutError,
  createTimeoutController,
  withJobTimeout,
  withJobTimeoutOrFallback,
  JobDeadline,
} from './JobTimeout';
