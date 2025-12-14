/**
 * Image Generation Logger
 * Unified structured logging for the image generation flow
 * Follows industry-standard logging patterns with consistent formatting
 * 
 * @module services/shared/logging/ImageGenerationLogger
 */

/**
 * Log levels for structured logging
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Log context interface for structured logging
 */
export interface ImageGenerationLogContext {
  storyId?: string;
  pageIndex?: number;
  jobId?: string;
  format?: string;
  stage?: string;
  duration?: number;
  [key: string]: unknown;
}

/**
 * Logger interface for dependency injection
 */
export interface IImageGenerationLogger {
  debug(message: string, context?: ImageGenerationLogContext): void;
  info(message: string, context?: ImageGenerationLogContext): void;
  warn(message: string, context?: ImageGenerationLogContext): void;
  error(message: string, error?: unknown, context?: ImageGenerationLogContext): void;
}

/**
 * Log entry structure
 */
interface LogEntry {
  timestamp: string;
  level: LogLevel;
  component: string;
  message: string;
  context?: ImageGenerationLogContext;
  error?: {
    message: string;
    stack?: string;
    name?: string;
  };
}

/**
 * Format log entry for console output
 */
function formatLogEntry(entry: LogEntry): string {
  const contextStr = entry.context 
    ? ` ${JSON.stringify(entry.context)}`
    : '';
  
  return `[${entry.component}] ${entry.message}${contextStr}`;
}

/**
 * Extract error details for logging
 */
function extractErrorDetails(error: unknown): LogEntry['error'] | undefined {
  if (!error) return undefined;
  
  if (error instanceof Error) {
    return {
      message: error.message,
      stack: error.stack,
      name: error.name,
    };
  }
  
  if (typeof error === 'string') {
    return { message: error };
  }
  
  if (error && typeof error === 'object' && 'message' in error) {
    return { message: String((error as { message: unknown }).message) };
  }
  
  return { message: String(error) };
}

/**
 * Image Generation Logger implementation
 * Provides consistent, structured logging across the image generation flow
 */
export class ImageGenerationLogger implements IImageGenerationLogger {
  private readonly component: string;
  private readonly isProduction: boolean;

  constructor(component: string) {
    this.component = component;
    this.isProduction = process.env.NODE_ENV === 'production';
  }

  debug(message: string, context?: ImageGenerationLogContext): void {
    // Skip debug logs in production
    if (this.isProduction) return;
    
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'debug',
      component: this.component,
      message,
      context,
    };
    
    console.debug(formatLogEntry(entry));
  }

  info(message: string, context?: ImageGenerationLogContext): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'info',
      component: this.component,
      message,
      context,
    };
    
    console.log(formatLogEntry(entry));
  }

  warn(message: string, context?: ImageGenerationLogContext): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'warn',
      component: this.component,
      message,
      context,
    };
    
    console.warn(formatLogEntry(entry));
  }

  error(message: string, error?: unknown, context?: ImageGenerationLogContext): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'error',
      component: this.component,
      message,
      context,
      error: extractErrorDetails(error),
    };
    
    console.error(formatLogEntry(entry));
    
    // Log error details separately for better debugging
    if (entry.error?.stack && !this.isProduction) {
      console.error(`Stack trace:`, entry.error.stack);
    }
  }
}

/**
 * Pre-configured loggers for different components
 */
export const loggers = {
  storyGeneration: new ImageGenerationLogger('StoryGeneration'),
  imageGeneration: new ImageGenerationLogger('ImageGeneration'),
  imageProcessor: new ImageGenerationLogger('ImageProcessor'),
  replicate: new ImageGenerationLogger('Replicate'),
  storage: new ImageGenerationLogger('Storage'),
  queue: new ImageGenerationLogger('Queue'),
} as const;

/**
 * Create a custom logger for a specific component
 */
export function createLogger(component: string): IImageGenerationLogger {
  return new ImageGenerationLogger(component);
}

/**
 * Measure execution time and log result
 */
export async function withTiming<T>(
  logger: IImageGenerationLogger,
  operation: string,
  fn: () => Promise<T>,
  context?: ImageGenerationLogContext
): Promise<T> {
  const startTime = Date.now();
  
  try {
    const result = await fn();
    const duration = Date.now() - startTime;
    
    logger.info(`${operation} completed`, { ...context, duration });
    
    return result;
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error(`${operation} failed`, error, { ...context, duration });
    throw error;
  }
}
