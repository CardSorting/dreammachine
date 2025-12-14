/**
 * Unified Observability Infrastructure
 * Centralized metrics, tracing, and logging for atomic observability
 * 
 * Following OpenTelemetry patterns for industry-standard observability
 * 
 * @module services/shared/observability
 */

// Core types
export type {
  IObserver,
  ISpan,
  IMetrics,
  ILogger,
  SpanContext,
  SpanStatus,
  MetricLabels,
  LogContext,
  ObservabilityConfig,
} from './types';

// Span/Tracing
export {
  Span,
  SpanKind,
  createSpan,
  withSpan,
  withAsyncSpan,
  getCurrentSpan,
  setCurrentSpan,
} from './tracing';

// Metrics
export {
  MetricsCollector,
  Counter,
  Histogram,
  Gauge,
  getMetrics,
  resetMetrics,
} from './metrics';

// Unified Logger (extends existing)
export {
  ObservabilityLogger,
  createObservabilityLogger,
  getLogger,
} from './logger';

// Flow Observer
export {
  FlowObserver,
  createFlowObserver,
  withFlowObservation,
} from './flowObserver';

// Flow Observer Types
export type {
  FlowStage,
  StageResult,
} from './flowObserver';

// Unified facade
export {
  Observability,
  getObservability,
  initObservability,
} from './facade';
