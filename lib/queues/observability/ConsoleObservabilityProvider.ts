/**
 * Console Observability Provider
 * 
 * Default implementation that logs to console
 * Suitable for development and simple production deployments
 * 
 * @module lib/queues/observability/ConsoleObservabilityProvider
 */

import type {
  IMetricsCollector,
  ITracer,
  ILogger,
  IObservabilityProvider,
  MetricData,
  MetricEventType,
  TraceContext,
  ISpan,
  LogLevel,
} from './interfaces';
import { randomUUID } from 'crypto';

/**
 * Console metrics collector
 */
class ConsoleMetricsCollector implements IMetricsCollector {
  emit(metric: MetricData): void {
    const logData = {
      type: 'metric',
      event: metric.event,
      queueName: metric.queueName,
      jobId: metric.jobId,
      workerName: metric.workerName,
      value: metric.value,
      tags: metric.tags,
      timestamp: new Date(metric.timestamp).toISOString(),
    };

    console.log('[Metrics]', JSON.stringify(logData, null, 2));
  }

  increment(name: string, value = 1, tags?: Record<string, string | number | boolean>): void {
    this.emit({
      event: 'job.enqueued' as MetricEventType,
      value,
      tags: { ...tags, metric: name },
      timestamp: Date.now(),
    });
  }

  gauge(name: string, value: number, tags?: Record<string, string | number | boolean>): void {
    this.emit({
      event: 'job.enqueued' as MetricEventType,
      value,
      tags: { ...tags, metric: name, type: 'gauge' },
      timestamp: Date.now(),
    });
  }

  histogram(
    name: string,
    value: number,
    tags?: Record<string, string | number | boolean>
  ): void {
    this.emit({
      event: 'job.enqueued' as MetricEventType,
      value,
      tags: { ...tags, metric: name, type: 'histogram' },
      timestamp: Date.now(),
    });
  }

  timing(
    name: string,
    durationMs: number,
    tags?: Record<string, string | number | boolean>
  ): void {
    this.emit({
      event: 'job.enqueued' as MetricEventType,
      value: durationMs,
      tags: { ...tags, metric: name, type: 'timing' },
      timestamp: Date.now(),
    });
  }
}

/**
 * Console tracer (no-op for now, can be enhanced)
 */
class ConsoleTracer implements ITracer {
  private currentContext: TraceContext | null = null;

  startSpan(name: string, context?: TraceContext): ISpan {
    const spanId = randomUUID();
    const traceId = context?.traceId || randomUUID();
    const parentSpanId = context?.spanId;

    this.currentContext = {
      traceId,
      spanId,
      parentSpanId,
      baggage: context?.baggage,
    };

    return new ConsoleSpan(name, this.currentContext);
  }

  getCurrentContext(): TraceContext | null {
    return this.currentContext;
  }
}

/**
 * Console span implementation
 */
class ConsoleSpan implements ISpan {
  private readonly name: string;
  private readonly context: TraceContext;
  private readonly startTime: number;
  private tags: Record<string, string | number | boolean> = {};
  private events: Array<{ name: string; attributes?: Record<string, string | number | boolean> }> =
    [];

  constructor(name: string, context: TraceContext) {
    this.name = name;
    this.context = context;
    this.startTime = Date.now();
  }

  setTag(key: string, value: string | number | boolean): void {
    this.tags[key] = value;
  }

  addEvent(name: string, attributes?: Record<string, string | number | boolean>): void {
    this.events.push({ name, attributes });
  }

  recordError(error: Error): void {
    this.setTag('error', true);
    this.setTag('error.message', error.message);
    this.setTag('error.name', error.name);
  }

  end(): void {
    const duration = Date.now() - this.startTime;
    console.log('[Trace]', {
      name: this.name,
      traceId: this.context.traceId,
      spanId: this.context.spanId,
      duration: `${duration}ms`,
      tags: this.tags,
      events: this.events,
    });
  }
}

/**
 * Console logger
 */
class ConsoleLogger implements ILogger {
  private log(level: LogLevel, message: string, context?: Record<string, unknown>, error?: Error): void {
    const logEntry = {
      level,
      message,
      context,
      timestamp: new Date().toISOString(),
      ...(error && {
        error: {
          name: error.name,
          message: error.message,
          stack: error.stack,
        },
      }),
    };

    const logMethod = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    logMethod(`[${level.toUpperCase()}]`, JSON.stringify(logEntry, null, 2));
  }

  debug(message: string, context?: Record<string, unknown>): void {
    this.log('debug', message, context);
  }

  info(message: string, context?: Record<string, unknown>): void {
    this.log('info', message, context);
  }

  warn(message: string, context?: Record<string, unknown>): void {
    this.log('warn', message, context);
  }

  error(message: string, error?: Error, context?: Record<string, unknown>): void {
    this.log('error', message, context, error);
  }
}

/**
 * Console observability provider
 */
export class ConsoleObservabilityProvider implements IObservabilityProvider {
  readonly metrics: IMetricsCollector = new ConsoleMetricsCollector();
  readonly tracer: ITracer = new ConsoleTracer();
  readonly logger: ILogger = new ConsoleLogger();
}

// Re-export types for convenience
export type { MetricEventType, MetricData, TraceContext, LogLevel, LogEntry } from './interfaces';
