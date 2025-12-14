/**
 * Observability Type Definitions
 * Following OpenTelemetry conventions
 * 
 * @module services/shared/observability/types
 */

/**
 * Span status for tracing
 */
export type SpanStatus = 'ok' | 'error' | 'unset';

/**
 * Span context for distributed tracing
 */
export interface SpanContext {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  operation: string;
  startTime: number;
  endTime?: number;
  status: SpanStatus;
  attributes: Record<string, unknown>;
  events: SpanEvent[];
}

/**
 * Span event for tracking discrete occurrences
 */
export interface SpanEvent {
  name: string;
  timestamp: number;
  attributes?: Record<string, unknown>;
}

/**
 * Metric labels for dimensional metrics
 */
export type MetricLabels = Record<string, string | number | boolean>;

/**
 * Log context for structured logging
 */
export interface LogContext {
  traceId?: string;
  spanId?: string;
  component?: string;
  operation?: string;
  duration?: number;
  [key: string]: unknown;
}

/**
 * Span interface for tracing operations
 */
export interface ISpan {
  readonly traceId: string;
  readonly spanId: string;
  readonly operation: string;
  
  setAttribute(key: string, value: unknown): this;
  setAttributes(attributes: Record<string, unknown>): this;
  addEvent(name: string, attributes?: Record<string, unknown>): this;
  setStatus(status: SpanStatus, message?: string): this;
  end(): void;
  
  getContext(): SpanContext;
}

/**
 * Metrics interface for recording measurements
 */
export interface IMetrics {
  counter(name: string, labels?: MetricLabels): void;
  increment(name: string, value?: number, labels?: MetricLabels): void;
  histogram(name: string, value: number, labels?: MetricLabels): void;
  gauge(name: string, value: number, labels?: MetricLabels): void;
  timing(name: string, duration: number, labels?: MetricLabels): void;
}

/**
 * Logger interface for structured logging
 */
export interface ILogger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, error?: unknown, context?: LogContext): void;
}

/**
 * Observer interface for unified observability
 */
export interface IObserver extends IMetrics, ILogger {
  startSpan(operation: string, parentSpan?: ISpan): ISpan;
  endSpan(span: ISpan): void;
}

/**
 * Observability configuration
 */
export interface ObservabilityConfig {
  serviceName: string;
  environment: 'development' | 'production' | 'test';
  enableTracing: boolean;
  enableMetrics: boolean;
  enableLogging: boolean;
  sampleRate: number;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

/**
 * Default configuration
 */
export const DEFAULT_OBSERVABILITY_CONFIG: ObservabilityConfig = {
  serviceName: 'storybook-weaver',
  environment: process.env.NODE_ENV === 'production' ? 'production' : 'development',
  enableTracing: true,
  enableMetrics: true,
  enableLogging: true,
  sampleRate: 1.0,
  logLevel: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
};
