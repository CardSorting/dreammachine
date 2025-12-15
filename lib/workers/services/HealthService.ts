/**
 * Health Service
 * 
 * Provides health checks and metrics for workers
 * 
 * @module lib/workers/services/HealthService
 */

import type { IHealthService, IWorkerRegistry, IConnectionManager } from '../core/interfaces';
import type {
  HealthCheckResult,
  WorkerHealthStatus,
  RedisHealthStatus,
  WorkerMetrics,
} from '../core/types';
import { WorkerLifecycleState } from '../core/types';
import { createLogger } from '../logger';

const logger = createLogger('health');

/**
 * Health Service Implementation
 */
export class HealthService implements IHealthService {
  private startedAt: Date = new Date();
  private healthCheckInterval: NodeJS.Timeout | null = null;

  constructor(
    private readonly registry: IWorkerRegistry,
    private readonly connectionManager: IConnectionManager
  ) {}

  /**
   * Get overall health status
   */
  async getHealthStatus(): Promise<HealthCheckResult> {
    const redisHealth = await this.getRedisHealth();
    const workerStatuses = this.getWorkerStatuses();
    const metrics = this.getMetrics();

    // System is healthy if Redis is connected and at least one worker is running
    const hasRunningWorkers = workerStatuses.some(
      (w) => w.state === WorkerLifecycleState.RUNNING && w.running
    );
    const healthy = redisHealth.connected && hasRunningWorkers;

    return {
      healthy,
      uptime: Math.floor((Date.now() - this.startedAt.getTime()) / 1000),
      timestamp: new Date().toISOString(),
      redis: redisHealth,
      workers: workerStatuses,
      metrics,
    };
  }

  /**
   * Check if system is healthy
   */
  async isHealthy(): Promise<boolean> {
    const status = await this.getHealthStatus();
    return status.healthy;
  }

  /**
   * Start periodic health checks
   */
  startHealthLogging(intervalMs: number): void {
    if (this.healthCheckInterval) {
      logger.warn('Health logging already started');
      return;
    }

    this.healthCheckInterval = setInterval(async () => {
      try {
        const status = await this.getHealthStatus();
        logger.info('Health check', {
          healthy: status.healthy,
          uptime: status.uptime,
          redis: status.redis.connected ? 'connected' : 'disconnected',
          workers: status.workers.length,
          jobsProcessed: status.metrics.jobsProcessed,
          jobsFailed: status.metrics.jobsFailed,
        });
      } catch (error) {
        logger.error('Health check failed', {
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }, intervalMs);

    logger.info('Health logging started', { intervalMs });
  }

  /**
   * Stop health logging
   */
  stopHealthLogging(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
      logger.info('Health logging stopped');
    }
  }

  /**
   * Get Redis health
   */
  private async getRedisHealth(): Promise<RedisHealthStatus> {
    const health = await this.connectionManager.getHealth();

    return {
      connected: health.connected,
      status: this.connectionManager.isReady() ? 'ready' : 'not_ready',
      latencyMs: health.latencyMs,
      error: health.error,
    };
  }

  /**
   * Get worker health statuses
   */
  private getWorkerStatuses(): WorkerHealthStatus[] {
    const statuses: WorkerHealthStatus[] = [];

    for (const instance of this.registry.getAll()) {
      const { worker, metadata } = instance;

      statuses.push({
        name: metadata.queueName,
        state: metadata.state,
        running: worker.isRunning(),
        paused: worker.isPaused(),
        concurrency: worker.opts.concurrency ?? 1,
        stats: { ...metadata.stats },
      });
    }

    return statuses;
  }

  /**
   * Get aggregated metrics
   */
  private getMetrics(): WorkerMetrics {
    const instances = this.registry.getAll();

    let totalJobsProcessed = 0;
    let totalJobsFailed = 0;
    let totalJobsActive = 0;
    let totalProcessingTimeMs = 0;
    let lastJobAt: Date | undefined;

    for (const instance of instances) {
      const stats = instance.metadata.stats;
      totalJobsProcessed += stats.jobsProcessed;
      totalJobsFailed += stats.jobsFailed;
      totalJobsActive += stats.jobsActive;
      totalProcessingTimeMs += stats.totalProcessingTimeMs;

      if (stats.lastJobAt) {
        if (!lastJobAt || stats.lastJobAt > lastJobAt) {
          lastJobAt = stats.lastJobAt;
        }
      }
    }

    const averageProcessingTimeMs =
      totalJobsProcessed > 0
        ? Math.round(totalProcessingTimeMs / totalJobsProcessed)
        : 0;

    return {
      jobsProcessed: totalJobsProcessed,
      jobsFailed: totalJobsFailed,
      jobsActive: totalJobsActive,
      averageProcessingTimeMs,
      lastJobAt: lastJobAt?.toISOString(),
      startedAt: this.startedAt.toISOString(),
    };
  }
}
