/**
 * Profile Module Observability
 *
 * Provides structured logging, metrics collection, and performance tracking.
 * Enables atomic observability for each operation.
 */

import type { ILogger, IMetricsCollector, ObservabilityContext, OperationMetrics } from './interfaces';

// =============================================================================
// Default Logger Implementation
// =============================================================================

/**
 * Default logger implementation using console
 * Can be replaced with a proper logging library (Winston, Pino, etc.)
 */
class DefaultLogger implements ILogger {
  debug(message: string, metadata?: Record<string, unknown>): void {
    if (process.env.NODE_ENV === 'development') {
      console.debug(`[PROFILE DEBUG] ${message}`, metadata || {});
    }
  }

  info(message: string, metadata?: Record<string, unknown>): void {
    console.info(`[PROFILE INFO] ${message}`, metadata || {});
  }

  warn(message: string, metadata?: Record<string, unknown>): void {
    console.warn(`[PROFILE WARN] ${message}`, metadata || {});
  }

  error(message: string, error: unknown, metadata?: Record<string, unknown>): void {
    const errorDetails = error instanceof Error 
      ? { message: error.message, stack: error.stack, name: error.name }
      : { error };
    
    console.error(`[PROFILE ERROR] ${message}`, { ...errorDetails, ...metadata });
  }
}

// =============================================================================
// Default Metrics Collector Implementation
// =============================================================================

/**
 * Default metrics collector implementation
 * Can be replaced with Prometheus, StatsD, DataDog, etc.
 */
class DefaultMetricsCollector implements IMetricsCollector {
  private operations: OperationMetrics[] = [];
  private counters: Map<string, number> = new Map();
  private histograms: Map<string, number[]> = new Map();

  recordOperation(metrics: OperationMetrics): void {
    this.operations.push(metrics);
    
    // In production, this would send to a metrics service
    if (process.env.NODE_ENV === 'development') {
      console.debug('[PROFILE METRICS]', metrics);
    }
  }

  incrementCounter(name: string, tags?: Record<string, string>): void {
    const key = tags ? `${name}:${JSON.stringify(tags)}` : name;
    this.counters.set(key, (this.counters.get(key) || 0) + 1);
  }

  recordHistogram(name: string, value: number, tags?: Record<string, string>): void {
    const key = tags ? `${name}:${JSON.stringify(tags)}` : name;
    const values = this.histograms.get(key) || [];
    values.push(value);
    this.histograms.set(key, values);
  }

  /**
   * Get all recorded operations (for testing/debugging)
   */
  getOperations(): OperationMetrics[] {
    return [...this.operations];
  }

  /**
   * Get counter value (for testing/debugging)
   */
  getCounter(name: string, tags?: Record<string, string>): number {
    const key = tags ? `${name}:${JSON.stringify(tags)}` : name;
    return this.counters.get(key) || 0;
  }
}

// =============================================================================
// Observability Factory
// =============================================================================

/**
 * Creates an observability context for an operation
 */
export function createObservabilityContext(
  operationId: string,
  logger?: ILogger,
  metrics?: IMetricsCollector,
  userId?: string,
  resourceId?: string
): ObservabilityContext {
  return {
    logger: logger || new DefaultLogger(),
    metrics: metrics || new DefaultMetricsCollector(),
    operationId,
    userId,
    resourceId,
  };
}

/**
 * Executes an operation with observability tracking
 */
export async function withObservability<T>(
  context: ObservabilityContext,
  operation: string,
  fn: () => Promise<T>
): Promise<T> {
  const startTime = Date.now();
  const { logger, metrics } = context;

  logger.debug(`Starting operation: ${operation}`, {
    operationId: context.operationId,
    userId: context.userId,
    resourceId: context.resourceId,
  });

  try {
    const result = await fn();
    const duration = Date.now() - startTime;

    metrics.recordOperation({
      operation,
      duration,
      success: true,
      metadata: {
        operationId: context.operationId,
        userId: context.userId,
        resourceId: context.resourceId,
      },
    });

    logger.debug(`Completed operation: ${operation}`, {
      operationId: context.operationId,
      duration,
    });

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);

    metrics.recordOperation({
      operation,
      duration,
      success: false,
      error: errorMessage,
      metadata: {
        operationId: context.operationId,
        userId: context.userId,
        resourceId: context.resourceId,
      },
    });

    logger.error(`Failed operation: ${operation}`, error, {
      operationId: context.operationId,
      duration,
    });

    throw error;
  }
}

/**
 * Generate a unique operation ID
 */
export function generateOperationId(): string {
  return `profile-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

// Export default instances for convenience
export const defaultLogger = new DefaultLogger();
export const defaultMetrics = new DefaultMetricsCollector();
