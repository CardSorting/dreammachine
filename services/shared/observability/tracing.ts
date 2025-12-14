/**
 * Distributed Tracing Implementation
 * Lightweight OpenTelemetry-compatible tracing
 * 
 * @module services/shared/observability/tracing
 */

import type { ISpan, SpanContext, SpanStatus, SpanEvent } from './types';

/**
 * Span kind for categorizing operations
 */
export enum SpanKind {
  INTERNAL = 'internal',
  CLIENT = 'client',
  SERVER = 'server',
  PRODUCER = 'producer',
  CONSUMER = 'consumer',
}

/**
 * Generate unique trace/span IDs
 */
function generateId(length: number = 16): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

/**
 * Current span context (thread-local equivalent for async context)
 */
let currentSpan: ISpan | null = null;

/**
 * Get current span
 */
export function getCurrentSpan(): ISpan | null {
  return currentSpan;
}

/**
 * Set current span
 */
export function setCurrentSpan(span: ISpan | null): void {
  currentSpan = span;
}

/**
 * Span implementation
 */
export class Span implements ISpan {
  readonly traceId: string;
  readonly spanId: string;
  readonly operation: string;
  
  private parentSpanId?: string;
  private startTime: number;
  private endTime?: number;
  private status: SpanStatus = 'unset';
  private statusMessage?: string;
  private attributes: Record<string, unknown> = {};
  private events: SpanEvent[] = [];
  private kind: SpanKind;
  private ended = false;
  
  constructor(
    operation: string,
    parentSpan?: ISpan,
    kind: SpanKind = SpanKind.INTERNAL
  ) {
    this.operation = operation;
    this.kind = kind;
    this.startTime = Date.now();
    
    if (parentSpan) {
      this.traceId = parentSpan.traceId;
      this.parentSpanId = parentSpan.spanId;
    } else {
      this.traceId = generateId(32);
    }
    
    this.spanId = generateId(16);
  }
  
  setAttribute(key: string, value: unknown): this {
    if (!this.ended) {
      this.attributes[key] = value;
    }
    return this;
  }
  
  setAttributes(attributes: Record<string, unknown>): this {
    if (!this.ended) {
      Object.assign(this.attributes, attributes);
    }
    return this;
  }
  
  addEvent(name: string, attributes?: Record<string, unknown>): this {
    if (!this.ended) {
      this.events.push({
        name,
        timestamp: Date.now(),
        attributes,
      });
    }
    return this;
  }
  
  setStatus(status: SpanStatus, message?: string): this {
    if (!this.ended) {
      this.status = status;
      this.statusMessage = message;
    }
    return this;
  }
  
  end(): void {
    if (!this.ended) {
      this.endTime = Date.now();
      this.ended = true;
      
      // Auto-set status to ok if not set
      if (this.status === 'unset') {
        this.status = 'ok';
      }
    }
  }
  
  getContext(): SpanContext {
    return {
      traceId: this.traceId,
      spanId: this.spanId,
      parentSpanId: this.parentSpanId,
      operation: this.operation,
      startTime: this.startTime,
      endTime: this.endTime,
      status: this.status,
      attributes: { ...this.attributes },
      events: [...this.events],
    };
  }
  
  /**
   * Get span duration in milliseconds
   */
  getDuration(): number {
    return (this.endTime ?? Date.now()) - this.startTime;
  }
}

/**
 * Create a new span
 */
export function createSpan(
  operation: string,
  parentSpan?: ISpan,
  kind: SpanKind = SpanKind.INTERNAL
): Span {
  return new Span(operation, parentSpan, kind);
}

/**
 * Execute function within a span context (sync)
 */
export function withSpan<T>(
  operation: string,
  fn: (span: ISpan) => T,
  parentSpan?: ISpan
): T {
  const span = createSpan(operation, parentSpan ?? currentSpan ?? undefined);
  const previousSpan = currentSpan;
  currentSpan = span;
  
  try {
    const result = fn(span);
    span.setStatus('ok');
    return result;
  } catch (error) {
    span.setStatus('error', error instanceof Error ? error.message : 'Unknown error');
    span.setAttribute('error', true);
    span.setAttribute('error.message', error instanceof Error ? error.message : String(error));
    throw error;
  } finally {
    span.end();
    currentSpan = previousSpan;
  }
}

/**
 * Execute async function within a span context
 */
export async function withAsyncSpan<T>(
  operation: string,
  fn: (span: ISpan) => Promise<T>,
  parentSpan?: ISpan
): Promise<T> {
  const span = createSpan(operation, parentSpan ?? currentSpan ?? undefined);
  const previousSpan = currentSpan;
  currentSpan = span;
  
  try {
    const result = await fn(span);
    span.setStatus('ok');
    return result;
  } catch (error) {
    span.setStatus('error', error instanceof Error ? error.message : 'Unknown error');
    span.setAttribute('error', true);
    span.setAttribute('error.message', error instanceof Error ? error.message : String(error));
    throw error;
  } finally {
    span.end();
    currentSpan = previousSpan;
  }
}
