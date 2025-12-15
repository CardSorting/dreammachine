/**
 * Observability Module
 * 
 * Centralized observability (metrics, tracing, logging) for queue operations
 * 
 * @module lib/queues/observability
 */

import type { IObservabilityProvider } from './interfaces';
import { ConsoleObservabilityProvider } from './ConsoleObservabilityProvider';

/**
 * Default observability provider (console-based)
 */
let observabilityProvider: IObservabilityProvider = new ConsoleObservabilityProvider();

/**
 * Set the observability provider
 * Allows plugging in different backends (Prometheus, Datadog, etc.)
 */
export function setObservabilityProvider(provider: IObservabilityProvider): void {
  observabilityProvider = provider;
}

/**
 * Get the current observability provider
 */
export function getObservabilityProvider(): IObservabilityProvider {
  return observabilityProvider;
}

/**
 * Get metrics collector
 */
export function getMetrics(): IObservabilityProvider['metrics'] {
  return observabilityProvider.metrics;
}

/**
 * Get tracer
 */
export function getTracer(): IObservabilityProvider['tracer'] {
  return observabilityProvider.tracer;
}

/**
 * Get logger
 */
export function getLogger(): IObservabilityProvider['logger'] {
  return observabilityProvider.logger;
}

// Types and implementations must be imported directly:
// - Types: import type { ... } from './interfaces'
// - Implementation: import { ConsoleObservabilityProvider } from './ConsoleObservabilityProvider'
