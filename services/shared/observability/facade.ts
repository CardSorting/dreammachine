/**
 * Observability Facade
 * Unified entry point for all observability features
 * 
 * @module services/shared/observability/facade
 */

import type {
  IObserver,
  ISpan,
  ObservabilityConfig,
  MetricLabels,
  LogContext,
} from './types';
import { DEFAULT_OBSERVABILITY_CONFIG } from './types';
import { createSpan, getCurrentSpan, setCurrentSpan, Span, SpanKind, withAsyncSpan } from './tracing';
import { getMetrics, MetricsCollector } from './metrics';
import { getLogger, ObservabilityLogger } from './logger';
import { createFlowObserver, FlowObserver, FlowStage } from './flowObserver';

/**
 * Unified observability facade
 */
export class Observability implements IObserver {
  private readonly config: ObservabilityConfig;
  private readonly metrics: MetricsCollector;
  private readonly logger: ObservabilityLogger;
  
  constructor(config: Partial<ObservabilityConfig> = {}) {
    this.config = { ...DEFAULT_OBSERVABILITY_CONFIG, ...config };
    this.metrics = getMetrics();
    this.logger = getLogger(this.config.serviceName);
  }
  
  // =========================================================================
  // Tracing
  // =========================================================================
  
  startSpan(operation: string, parentSpan?: ISpan): ISpan {
    if (!this.config.enableTracing) {
      // Return a no-op span
      return new Span(operation, parentSpan);
    }
    
    return createSpan(operation, parentSpan ?? getCurrentSpan() ?? undefined);
  }
  
  endSpan(span: ISpan): void {
    span.end();
  }
  
  async withSpan<T>(operation: string, fn: (span: ISpan) => Promise<T>): Promise<T> {
    return withAsyncSpan(operation, fn);
  }
  
  // =========================================================================
  // Metrics
  // =========================================================================
  
  counter(name: string, labels?: MetricLabels): void {
    if (this.config.enableMetrics) {
      this.metrics.counter(name, labels);
    }
  }
  
  increment(name: string, value?: number, labels?: MetricLabels): void {
    if (this.config.enableMetrics) {
      this.metrics.increment(name, value, labels);
    }
  }
  
  histogram(name: string, value: number, labels?: MetricLabels): void {
    if (this.config.enableMetrics) {
      this.metrics.histogram(name, value, labels);
    }
  }
  
  gauge(name: string, value: number, labels?: MetricLabels): void {
    if (this.config.enableMetrics) {
      this.metrics.gauge(name, value, labels);
    }
  }
  
  timing(name: string, duration: number, labels?: MetricLabels): void {
    if (this.config.enableMetrics) {
      this.metrics.timing(name, duration, labels);
    }
  }
  
  // =========================================================================
  // Logging
  // =========================================================================
  
  debug(message: string, context?: LogContext): void {
    if (this.config.enableLogging) {
      this.logger.debug(message, context);
    }
  }
  
  info(message: string, context?: LogContext): void {
    if (this.config.enableLogging) {
      this.logger.info(message, context);
    }
  }
  
  warn(message: string, context?: LogContext): void {
    if (this.config.enableLogging) {
      this.logger.warn(message, context);
    }
  }
  
  error(message: string, error?: unknown, context?: LogContext): void {
    if (this.config.enableLogging) {
      this.logger.error(message, error, context);
    }
  }
  
  // =========================================================================
  // Flow Observation
  // =========================================================================
  
  createFlowObserver(
    flowName: string,
    stages: FlowStage[],
    onProgress?: (stage: string, progress: number, message?: string) => void
  ): FlowObserver {
    return createFlowObserver(flowName, stages, onProgress);
  }
  
  // =========================================================================
  // Utilities
  // =========================================================================
  
  /**
   * Time an operation
   */
  async time<T>(
    name: string,
    fn: () => Promise<T>,
    labels?: MetricLabels
  ): Promise<T> {
    const start = Date.now();
    try {
      const result = await fn();
      this.timing(name, Date.now() - start, { ...labels, success: 'true' });
      return result;
    } catch (error) {
      this.timing(name, Date.now() - start, { ...labels, success: 'false' });
      throw error;
    }
  }
  
  /**
   * Get metrics snapshot
   */
  getMetricsSnapshot(): Record<string, unknown> {
    return this.metrics.getSnapshot();
  }
  
  /**
   * Get configuration
   */
  getConfig(): ObservabilityConfig {
    return { ...this.config };
  }
}

// Singleton instance
let observabilityInstance: Observability | null = null;

/**
 * Initialize observability with configuration
 */
export function initObservability(config?: Partial<ObservabilityConfig>): Observability {
  observabilityInstance = new Observability(config);
  return observabilityInstance;
}

/**
 * Get global observability instance
 */
export function getObservability(): Observability {
  if (!observabilityInstance) {
    observabilityInstance = new Observability();
  }
  return observabilityInstance;
}
