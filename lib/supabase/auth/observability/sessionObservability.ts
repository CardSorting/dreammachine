/**
 * Session Observability Layer
 * 
 * Provides comprehensive logging, metrics, and error tracking for session operations.
 * This enables atomic observability of all session-related operations.
 * 
 * Features:
 * - Operation tracking with unique IDs
 * - Structured logging
 * - Error tracking with context
 * - Performance metrics
 * - Debug information
 */

import type { AuthError } from '@supabase/supabase-js';

export interface OperationContext {
  [key: string]: unknown;
}

export interface OperationMetrics {
  operationId: string;
  operation: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  success?: boolean;
  error?: Error | AuthError;
  context?: OperationContext;
}

class SessionObservability {
  private operations = new Map<string, OperationMetrics>();
  private readonly enableDebugLogging = process.env.NODE_ENV === 'development';
  private readonly enableMetrics = true;

  /**
   * Start tracking an operation
   * 
   * @param operation - Operation name
   * @returns Unique operation ID
   */
  startOperation(operation: string): string {
    const operationId = this.generateOperationId();
    const metrics: OperationMetrics = {
      operationId,
      operation,
      startTime: Date.now(),
    };

    this.operations.set(operationId, metrics);

    if (this.enableDebugLogging) {
      console.log(`[SessionObservability] Started: ${operation}`, {
        operationId,
      });
    }

    return operationId;
  }

  /**
   * End tracking an operation
   * 
   * @param operationId - Operation ID
   */
  endOperation(operationId: string): void {
    const metrics = this.operations.get(operationId);
    if (!metrics) {
      if (this.enableDebugLogging) {
        console.warn(`[SessionObservability] Operation not found: ${operationId}`);
      }
      return;
    }

    metrics.endTime = Date.now();
    metrics.duration = metrics.endTime - metrics.startTime;

    if (this.enableDebugLogging && metrics.duration > 1000) {
      console.warn(
        `[SessionObservability] Slow operation: ${metrics.operation} took ${metrics.duration}ms`,
        { operationId }
      );
    }

    // Clean up old operations (keep last 100)
    if (this.operations.size > 100) {
      const oldestOperation = Array.from(this.operations.entries())
        .sort((a, b) => (a[1].startTime || 0) - (b[1].startTime || 0))[0];
      if (oldestOperation) {
        this.operations.delete(oldestOperation[0]);
      }
    }
  }

  /**
   * Log successful operation
   * 
   * @param operationId - Operation ID
   * @param operation - Operation name
   * @param context - Additional context
   */
  logSuccess(
    operationId: string,
    operation: string,
    context?: OperationContext
  ): void {
    const metrics = this.operations.get(operationId);
    if (metrics) {
      metrics.success = true;
      metrics.context = context;
    }

    if (this.enableDebugLogging) {
      console.log(`[SessionObservability] Success: ${operation}`, {
        operationId,
        ...context,
      });
    }
  }

  /**
   * Log error
   * 
   * @param operationId - Operation ID
   * @param operation - Operation name
   * @param error - Error object
   * @param context - Additional context
   */
  logError(
    operationId: string,
    operation: string,
    error: Error | AuthError,
    context?: OperationContext
  ): void {
    const metrics = this.operations.get(operationId);
    if (metrics) {
      metrics.success = false;
      metrics.error = error;
      metrics.context = context;
    }

    // Always log errors, even in production
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStatus =
      'status' in error && typeof error.status === 'number'
        ? error.status
        : undefined;

    console.error(`[SessionObservability] Error: ${operation}`, {
      operationId,
      error: errorMessage,
      status: errorStatus,
      ...context,
    });
  }

  /**
   * Log informational message
   * 
   * @param operationId - Operation ID
   * @param operation - Operation name
   * @param context - Additional context
   */
  logInfo(
    operationId: string,
    operation: string,
    context?: OperationContext
  ): void {
    if (this.enableDebugLogging) {
      console.log(`[SessionObservability] Info: ${operation}`, {
        operationId,
        ...context,
      });
    }
  }

  /**
   * Get operation metrics
   * 
   * @param operationId - Operation ID
   * @returns Operation metrics or undefined
   */
  getMetrics(operationId: string): OperationMetrics | undefined {
    return this.operations.get(operationId);
  }

  /**
   * Get all operation metrics
   * 
   * @returns Array of all operation metrics
   */
  getAllMetrics(): OperationMetrics[] {
    return Array.from(this.operations.values());
  }

  /**
   * Generate unique operation ID
   * 
   * @returns Unique operation ID
   */
  private generateOperationId(): string {
    return `op_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }
}

// Export singleton instance
export function createSessionObservability(): SessionObservability {
  return new SessionObservability();
}
