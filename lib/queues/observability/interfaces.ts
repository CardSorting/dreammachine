/**
 * Observability Interfaces
 * 
 * Defines contracts for metrics, tracing, and logging to enable
 * pluggable observability backends (console, Prometheus, Datadog, etc.)
 * 
 * @module lib/queues/observability/interfaces
 */

/**
 * Metric event types
 */
export type MetricEventType =
  | 'job.enqueued'
  | 'job.completed'
  | 'job.failed'
  | 'job.cancelled'
  | 'job.retried'
  | 'queue.created'
  | 'queue.closed'
  | 'queue.paused'
  | 'queue.resumed'
  | 'queue.cleaned'
  | 'worker.started'
  | 'worker.stopped'
  | 'worker.error';

/**
 * Metric data structure
 */
export interface MetricData {
  readonly event: MetricEventType;
  readonly queueName?: string;
  readonly jobId?: string;
  readonly workerName?: string;
  readonly value?: number;
  readonly tags?: Record<string, string | number | boolean>;
  readonly timestamp: number;
}

/**
 * Trace context for distributed tracing
 */
export interface TraceContext {
  readonly traceId: string;
  readonly spanId: string;
  readonly parentSpanId?: string;
  readonly baggage?: Record<string, string>;
}

/**
 * Log level
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Log entry structure
 */
export interface LogEntry {
  readonly level: LogLevel;
  readonly message: string;
  readonly context?: Record<string, unknown>;
  readonly error?: Error;
  readonly timestamp: number;
  readonly traceContext?: TraceContext;
}

/**
 * Metrics collector interface
 * Handles metric emission and aggregation
 */
export interface IMetricsCollector {
  /**
   * Emit a metric event
   */
  emit(metric: MetricData): void;

  /**
   * Record a counter increment
   */
  increment(name: string, value?: number, tags?: Record<string, string | number | boolean>): void;

  /**
   * Record a gauge value
   */
  gauge(name: string, value: number, tags?: Record<string, string | number | boolean>): void;

  /**
   * Record a histogram value
   */
  histogram(name: string, value: number, tags?: Record<string, string | number | boolean>): void;

  /**
   * Record timing information
   */
  timing(name: string, durationMs: number, tags?: Record<string, string | number | boolean>): void;
}

/**
 * Tracer interface for distributed tracing
 */
export interface ITracer {
  /**
   * Start a new span
   */
  startSpan(name: string, context?: TraceContext): ISpan;

  /**
   * Get current trace context
   */
  getCurrentContext(): TraceContext | null;
}

/**
 * Span interface for tracing operations
 */
export interface ISpan {
  /**
   * Set a tag on the span
   */
  setTag(key: string, value: string | number | boolean): void;

  /**
   * Add an event to the span
   */
  addEvent(name: string, attributes?: Record<string, string | number | boolean>): void;

  /**
   * Record an error
   */
  recordError(error: Error): void;

  /**
   * End the span
   */
  end(): void;
}

/**
 * Logger interface for structured logging
 */
export interface ILogger {
  /**
   * Log a debug message
   */
  debug(message: string, context?: Record<string, unknown>): void;

  /**
   * Log an info message
   */
  info(message: string, context?: Record<string, unknown>): void;

  /**
   * Log a warning message
   */
  warn(message: string, context?: Record<string, unknown>): void;

  /**
   * Log an error message
   */
  error(message: string, error?: Error, context?: Record<string, unknown>): void;
}

/**
 * Observability provider interface
 * Combines metrics, tracing, and logging
 */
export interface IObservabilityProvider {
  readonly metrics: IMetricsCollector;
  readonly tracer: ITracer;
  readonly logger: ILogger;
}
