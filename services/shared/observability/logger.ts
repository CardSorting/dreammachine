/**
 * Observability-Enhanced Logger
 * Extends structured logging with tracing context
 * 
 * @module services/shared/observability/logger
 */

import type { ILogger, LogContext } from './types';
import { getCurrentSpan } from './tracing';

/**
 * Log level priority
 */
const LOG_LEVEL_PRIORITY: Record<string, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

/**
 * Observability-enhanced logger
 */
export class ObservabilityLogger implements ILogger {
  private readonly component: string;
  private readonly minLevel: string;
  private readonly isProduction: boolean;
  
  constructor(component: string, minLevel: string = 'debug') {
    this.component = component;
    this.minLevel = minLevel;
    this.isProduction = process.env.NODE_ENV === 'production';
  }
  
  debug(message: string, context?: LogContext): void {
    if (this.shouldLog('debug')) {
      this.log('debug', message, context);
    }
  }
  
  info(message: string, context?: LogContext): void {
    if (this.shouldLog('info')) {
      this.log('info', message, context);
    }
  }
  
  warn(message: string, context?: LogContext): void {
    if (this.shouldLog('warn')) {
      this.log('warn', message, context);
    }
  }
  
  error(message: string, error?: unknown, context?: LogContext): void {
    if (this.shouldLog('error')) {
      const errorDetails = this.extractErrorDetails(error);
      this.log('error', message, {
        ...context,
        error: errorDetails,
      });
    }
  }
  
  private shouldLog(level: string): boolean {
    return LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[this.minLevel];
  }
  
  private log(level: string, message: string, context?: LogContext): void {
    // Enrich with span context
    const span = getCurrentSpan();
    const enrichedContext: LogContext = {
      ...context,
      component: this.component,
      timestamp: new Date().toISOString(),
    };
    
    if (span) {
      enrichedContext.traceId = span.traceId;
      enrichedContext.spanId = span.spanId;
      enrichedContext.operation = span.operation;
    }
    
    // Format log entry
    const entry = this.formatEntry(level, message, enrichedContext);
    
    // Output
    switch (level) {
      case 'debug':
        console.debug(entry);
        break;
      case 'info':
        console.log(entry);
        break;
      case 'warn':
        console.warn(entry);
        break;
      case 'error':
        console.error(entry);
        break;
    }
  }
  
  private formatEntry(level: string, message: string, context: LogContext): string {
    if (this.isProduction) {
      // JSON format for production (machine-readable)
      return JSON.stringify({
        level,
        message,
        ...context,
      });
    }
    
    // Human-readable format for development
    const contextStr = Object.entries(context)
      .filter(([k]) => !['timestamp', 'component'].includes(k))
      .map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`)
      .join(' ');
    
    const traceInfo = context.traceId 
      ? ` [${context.traceId.slice(0, 8)}]` 
      : '';
    
    return `[${this.component}]${traceInfo} ${message}${contextStr ? ` | ${contextStr}` : ''}`;
  }
  
  private extractErrorDetails(error: unknown): Record<string, unknown> | undefined {
    if (!error) return undefined;
    
    if (error instanceof Error) {
      return {
        name: error.name,
        message: error.message,
        stack: error.stack,
      };
    }
    
    if (typeof error === 'string') {
      return { message: error };
    }
    
    return { raw: String(error) };
  }
}

// Logger registry
const loggers: Map<string, ObservabilityLogger> = new Map();

/**
 * Create a logger for a component
 */
export function createObservabilityLogger(
  component: string,
  minLevel?: string
): ObservabilityLogger {
  return new ObservabilityLogger(component, minLevel);
}

/**
 * Get or create a logger for a component
 */
export function getLogger(component: string): ObservabilityLogger {
  if (!loggers.has(component)) {
    loggers.set(component, createObservabilityLogger(component));
  }
  return loggers.get(component)!;
}
