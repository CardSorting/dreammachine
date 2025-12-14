/**
 * Structured Logger for Workers
 * 
 * Provides consistent, structured logging with log levels and context.
 * Follows 12-factor app logging principles (stdout/stderr, no log files).
 * 
 * @module lib/workers/logger
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogContext {
  [key: string]: unknown;
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: LogContext;
  processType?: 'web' | 'worker';
  pid?: number;
}

/**
 * Get log level from environment or default
 */
function getLogLevel(): LogLevel {
  const envLevel = process.env.LOG_LEVEL?.toLowerCase();
  if (envLevel === 'debug' || envLevel === 'info' || envLevel === 'warn' || envLevel === 'error') {
    return envLevel;
  }
  return process.env.NODE_ENV === 'production' ? 'info' : 'debug';
}

/**
 * Log level priority (higher = more severe)
 */
const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

/**
 * Log level icons for visual distinction
 */
const LOG_ICONS: Record<LogLevel, string> = {
  debug: '🔍',
  info: 'ℹ️',
  warn: '⚠️',
  error: '❌',
};

/**
 * Worker Logger class
 * Creates a logger instance with optional prefix and context
 */
class WorkerLogger {
  private prefix: string;
  private defaultContext: LogContext;
  private minLevel: LogLevel;
  private processType: 'web' | 'worker';

  constructor(
    prefix: string = '',
    defaultContext: LogContext = {},
    processType: 'web' | 'worker' = 'worker'
  ) {
    this.prefix = prefix;
    this.defaultContext = defaultContext;
    this.minLevel = getLogLevel();
    this.processType = processType;
  }

  /**
   * Check if a log level should be logged
   */
  private shouldLog(level: LogLevel): boolean {
    return LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[this.minLevel];
  }

  /**
   * Format log entry for output
   */
  private formatEntry(entry: LogEntry): string {
    const icon = LOG_ICONS[entry.level];
    const prefix = this.prefix ? `[${this.prefix}]` : '';
    const context = entry.context && Object.keys(entry.context).length > 0
      ? ` ${JSON.stringify(entry.context)}`
      : '';
    
    // In production, use structured JSON logging
    if (process.env.NODE_ENV === 'production') {
      return JSON.stringify({
        ...entry,
        prefix: this.prefix || undefined,
      });
    }
    
    // In development, use human-readable format
    return `${icon} ${prefix} ${entry.message}${context}`;
  }

  /**
   * Log a message at the specified level
   */
  private log(level: LogLevel, message: string, context?: LogContext): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context: { ...this.defaultContext, ...context },
      processType: this.processType,
      pid: process.pid,
    };

    const formatted = this.formatEntry(entry);

    if (level === 'error') {
      console.error(formatted);
    } else if (level === 'warn') {
      console.warn(formatted);
    } else {
      console.log(formatted);
    }
  }

  /**
   * Debug level log
   */
  debug(message: string, context?: LogContext): void {
    this.log('debug', message, context);
  }

  /**
   * Info level log
   */
  info(message: string, context?: LogContext): void {
    this.log('info', message, context);
  }

  /**
   * Warning level log
   */
  warn(message: string, context?: LogContext): void {
    this.log('warn', message, context);
  }

  /**
   * Error level log
   */
  error(message: string, context?: LogContext): void {
    this.log('error', message, context);
  }

  /**
   * Log job start
   */
  jobStart(queueName: string, jobId: string, context?: LogContext): void {
    this.info(`Job started`, { queue: queueName, jobId, ...context });
  }

  /**
   * Log job completion
   */
  jobComplete(queueName: string, jobId: string, durationMs: number, context?: LogContext): void {
    this.info(`Job completed`, { queue: queueName, jobId, durationMs, ...context });
  }

  /**
   * Log job failure
   */
  jobFailed(queueName: string, jobId: string, error: Error, context?: LogContext): void {
    this.error(`Job failed`, {
      queue: queueName,
      jobId,
      error: error.message,
      stack: error.stack,
      ...context,
    });
  }

  /**
   * Create a child logger with additional prefix/context
   */
  child(prefix: string, context?: LogContext): WorkerLogger {
    const newPrefix = this.prefix ? `${this.prefix}:${prefix}` : prefix;
    return new WorkerLogger(
      newPrefix,
      { ...this.defaultContext, ...context },
      this.processType
    );
  }
}

/**
 * Create a logger instance for workers
 */
export function createLogger(
  prefix: string = 'worker',
  context?: LogContext,
  processType: 'web' | 'worker' = 'worker'
): WorkerLogger {
  return new WorkerLogger(prefix, context, processType);
}

/**
 * Default worker logger instance
 */
export const workerLogger = createLogger('worker');

/**
 * Default web logger instance
 */
export const webLogger = createLogger('web', {}, 'web');

