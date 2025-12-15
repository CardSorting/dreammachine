/**
 * Worker Observability Service
 * 
 * Centralized observability tracking for workers
 * 
 * @module lib/workers/services/ObservabilityService
 */

import type { IObservabilityService } from '../core/interfaces';
import { createLogger } from '../logger';
import { getObservability } from '../../../services/shared/observability/facade';

const logger = createLogger('observability');
const observability = getObservability();

/**
 * Observability Service Implementation
 */
export class ObservabilityService implements IObservabilityService {
  /**
   * Track job completion
   */
  trackJobCompleted(queueName: string, jobId: string, durationMs: number): void {
    try {
      // Metrics
      observability.increment('worker.job.completed', 1, { queue: queueName });
      observability.histogram('worker.job.duration', durationMs, { queue: queueName });

      // Logging
      logger.debug('Job completed', {
        queue: queueName,
        jobId,
        durationMs,
      });
    } catch (error) {
      logger.error('Error tracking job completion', {
        queue: queueName,
        jobId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Track job failure
   */
  trackJobFailed(queueName: string, jobId: string, error: Error, attempts: number): void {
    try {
      // Metrics
      observability.increment('worker.job.failed', 1, {
        queue: queueName,
        attempts: String(attempts),
      });

      // Logging
      logger.error('Job failed', {
        queue: queueName,
        jobId,
        error: error.message,
        attempts,
      });
    } catch (err) {
      logger.error('Error tracking job failure', {
        queue: queueName,
        jobId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  /**
   * Track worker event
   */
  trackWorkerEvent(
    event: string,
    queueName: string,
    data?: Record<string, unknown>
  ): void {
    try {
      // Metrics
      observability.increment('worker.event', 1, {
        queue: queueName,
        event,
      });

      // Logging
      logger.debug('Worker event', {
        queue: queueName,
        event,
        ...data,
      });
    } catch (error) {
      logger.error('Error tracking worker event', {
        queue: queueName,
        event,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Track connection event
   */
  trackConnectionEvent(
    event: string,
    type: string,
    data?: Record<string, unknown>
  ): void {
    try {
      // Metrics
      observability.increment('worker.connection.event', 1, {
        type,
        event,
      });

      // Logging
      logger.debug('Connection event', {
        type,
        event,
        ...data,
      });
    } catch (error) {
      logger.error('Error tracking connection event', {
        type,
        event,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
