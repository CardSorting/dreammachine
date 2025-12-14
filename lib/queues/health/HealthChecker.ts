/**
 * Health Checker
 * 
 * Separates health check concerns from queue operations
 * Provides atomic health checks for observability
 * 
 * @module lib/queues/health/HealthChecker
 */

import type { Queue } from 'bullmq';
import { getLogger, getMetrics } from '../observability';
import type { QueueStats } from '../repository/interfaces';

/**
 * Health check result
 */
export interface HealthCheckResult {
  readonly healthy: boolean;
  readonly timestamp: number;
  readonly details?: Record<string, unknown>;
  readonly error?: string;
}

/**
 * Queue health status
 */
export interface QueueHealthStatus {
  readonly queueName: string;
  readonly healthy: boolean;
  readonly stats?: QueueStats;
  readonly error?: string;
  readonly timestamp: number;
}

/**
 * System health status
 */
export interface SystemHealthStatus {
  readonly healthy: boolean;
  readonly redis: HealthCheckResult;
  readonly queues: QueueHealthStatus[];
  readonly timestamp: number;
}

/**
 * Health checker interface
 */
export interface IHealthChecker {
  /**
   * Check queue health
   */
  checkQueue(queue: Queue, queueName: string): Promise<QueueHealthStatus>;

  /**
   * Check system health
   */
  checkSystem(queues: Array<{ queue: Queue; name: string }>, redisHealth: HealthCheckResult): Promise<SystemHealthStatus>;
}

/**
 * Default health checker implementation
 */
export class DefaultHealthChecker implements IHealthChecker {
  private readonly logger = getLogger();
  private readonly metrics = getMetrics();

  async checkQueue(queue: Queue, queueName: string): Promise<QueueHealthStatus> {
    const startTime = Date.now();

    try {
      const [counts, isPaused] = await Promise.all([
        queue.getJobCounts(),
        queue.isPaused(),
      ]);

      const stats: QueueStats = {
        waiting: counts.waiting || 0,
        active: counts.active || 0,
        completed: counts.completed || 0,
        failed: counts.failed || 0,
        delayed: counts.delayed || 0,
        paused: isPaused ? 1 : 0,
        timestamp: Date.now(),
      };

      const duration = Date.now() - startTime;
      this.metrics.timing(`health.check.queue.${queueName}`, duration);

      return {
        queueName,
        healthy: true,
        stats,
        timestamp: Date.now(),
      };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(`Health check failed for queue ${queueName}`, err);

      return {
        queueName,
        healthy: false,
        error: err.message,
        timestamp: Date.now(),
      };
    }
  }

  async checkSystem(
    queues: Array<{ queue: Queue; name: string }>,
    redisHealth: HealthCheckResult
  ): Promise<SystemHealthStatus> {
    const startTime = Date.now();

    try {
      const queueHealthChecks = await Promise.all(
        queues.map(({ queue, name }) => this.checkQueue(queue, name))
      );

      const allHealthy = redisHealth.healthy && queueHealthChecks.every((q) => q.healthy);
      const duration = Date.now() - startTime;

      this.metrics.timing('health.check.system', duration);
      this.metrics.gauge('health.system.healthy', allHealthy ? 1 : 0);

      return {
        healthy: allHealthy,
        redis: redisHealth,
        queues: queueHealthChecks,
        timestamp: Date.now(),
      };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error('System health check failed', err);

      return {
        healthy: false,
        redis: redisHealth,
        queues: [],
        timestamp: Date.now(),
      };
    }
  }
}

/**
 * Singleton health checker instance
 */
let healthCheckerInstance: IHealthChecker = new DefaultHealthChecker();

/**
 * Set the health checker implementation
 */
export function setHealthChecker(checker: IHealthChecker): void {
  healthCheckerInstance = checker;
}

/**
 * Get the health checker instance
 */
export function getHealthChecker(): IHealthChecker {
  return healthCheckerInstance;
}
