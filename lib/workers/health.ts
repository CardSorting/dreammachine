/**
 * Worker Health Monitoring Service
 * 
 * Provides health checks, metrics collection, and monitoring for BullMQ workers.
 * Refactored to use centralized HealthService while maintaining backward compatibility.
 * 
 * @module lib/workers/health
 */

import type { Worker } from 'bullmq';
import type Redis from 'ioredis';
import { createLogger } from './logger';
import { HealthService } from './services/HealthService';
import { WorkerRegistry } from './services/WorkerRegistry';
import { ConnectionService } from './services/ConnectionService';
import type {
  WorkerHealthStatus,
  RedisHealthStatus,
  HealthStatus,
  WorkerMetrics,
} from './core/types';

const logger = createLogger('health');

/**
 * Legacy Worker Health Service
 * Maintains backward compatibility while using new HealthService internally
 */
class WorkerHealthService {
  private healthService: HealthService | null = null;
  private registry: WorkerRegistry | null = null;
  private connectionService: ConnectionService | null = null;
  private startedAt: Date = new Date();
  private jobsProcessed: number = 0;
  private jobsFailed: number = 0;
  private totalProcessingTimeMs: number = 0;
  private lastJobAt?: Date;
  private healthCheckInterval: NodeJS.Timeout | null = null;

  /**
   * Initialize health service with dependencies
   */
  private ensureInitialized(): void {
    if (!this.registry) {
      this.registry = new WorkerRegistry();
    }
    if (!this.connectionService) {
      this.connectionService = new ConnectionService();
    }
    if (!this.healthService) {
      this.healthService = new HealthService(this.registry, this.connectionService);
    }
  }

  /**
   * Register a worker for health monitoring
   * @deprecated Use WorkerLifecycleService instead
   */
  registerWorker(name: string, worker: Worker): void {
    // Legacy tracking for backward compatibility
    this.jobsProcessed = 0;
    this.jobsFailed = 0;
    
    worker.on('completed', () => {
      this.jobsProcessed++;
      this.lastJobAt = new Date();
    });

    worker.on('failed', () => {
      this.jobsFailed++;
      this.lastJobAt = new Date();
    });

    logger.info(`Worker registered for health monitoring`, { name });
  }

  /**
   * Unregister a worker
   * @deprecated Use WorkerRegistry instead
   */
  unregisterWorker(name: string): void {
    logger.info(`Worker unregistered from health monitoring`, { name });
  }

  /**
   * Set Redis connection for health checks
   * @deprecated Use ConnectionService instead
   */
  setRedisConnection(connection: Redis): void {
    // Connection is managed by ConnectionService
    logger.debug('Redis connection set (managed by ConnectionService)');
  }

  /**
   * Track job processing time
   */
  trackJobDuration(durationMs: number): void {
    this.totalProcessingTimeMs += durationMs;
  }

  /**
   * Check Redis health
   */
  async checkRedisHealth(): Promise<RedisHealthStatus> {
    this.ensureInitialized();
    const health = await this.connectionService!.getHealth();

    return {
      connected: health.connected,
      status: this.connectionService!.isReady() ? 'ready' : 'not_ready',
      latencyMs: health.latencyMs,
      error: health.error,
    };
  }

  /**
   * Get worker health statuses
   */
  getWorkerStatuses(): WorkerHealthStatus[] {
    this.ensureInitialized();
    return this.healthService!.getHealthStatus().then(status => 
      status.workers.map(w => ({
        name: w.name,
        running: w.running,
        paused: w.paused,
        concurrency: w.concurrency,
      }))
    ).catch(() => []);
  }

  /**
   * Get metrics
   */
  getMetrics(): WorkerMetrics {
    this.ensureInitialized();
    return this.healthService!.getHealthStatus().then(status => ({
      jobsProcessed: status.metrics.jobsProcessed,
      jobsFailed: status.metrics.jobsFailed,
      jobsActive: status.metrics.jobsActive,
      averageProcessingTimeMs: status.metrics.averageProcessingTimeMs,
      lastJobAt: status.metrics.lastJobAt,
      startedAt: status.metrics.startedAt,
    })).catch(() => ({
      jobsProcessed: this.jobsProcessed,
      jobsFailed: this.jobsFailed,
      jobsActive: 0,
      averageProcessingTimeMs: this.jobsProcessed > 0
        ? Math.round(this.totalProcessingTimeMs / this.jobsProcessed)
        : 0,
      lastJobAt: this.lastJobAt?.toISOString(),
      startedAt: this.startedAt.toISOString(),
    }));
  }

  /**
   * Get overall health status
   */
  async getHealthStatus(): Promise<HealthStatus> {
    this.ensureInitialized();
    
    try {
      const status = await this.healthService!.getHealthStatus();
      return {
        healthy: status.healthy,
        uptime: status.uptime,
        timestamp: status.timestamp,
        redis: status.redis,
        workers: status.workers.map(w => ({
          name: w.name,
          running: w.running,
          paused: w.paused,
          concurrency: w.concurrency,
        })),
        metrics: status.metrics,
      };
    } catch (error) {
      // Fallback to legacy implementation
      const redisHealth = await this.checkRedisHealth();
      const workerStatuses = this.getWorkerStatuses();
      const metrics = this.getMetrics();

      const hasRunningWorkers = Array.isArray(workerStatuses) && workerStatuses.some(w => w.running);
      const healthy = redisHealth.connected && hasRunningWorkers;

      return {
        healthy,
        uptime: Math.floor((Date.now() - this.startedAt.getTime()) / 1000),
        timestamp: new Date().toISOString(),
        redis: redisHealth,
        workers: Array.isArray(workerStatuses) ? workerStatuses : [],
        metrics: metrics instanceof Promise ? await metrics : metrics,
      };
    }
  }

  /**
   * Start periodic health logging
   */
  startHealthLogging(intervalMs: number = 60000): void {
    if (this.healthCheckInterval) {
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
   * Reset state (for testing)
   */
  reset(): void {
    this.jobsProcessed = 0;
    this.jobsFailed = 0;
    this.totalProcessingTimeMs = 0;
    this.lastJobAt = undefined;
    this.stopHealthLogging();
    this.healthService = null;
    this.registry = null;
    this.connectionService = null;
  }
}

// Singleton instance for backward compatibility
export const workerHealthService = new WorkerHealthService();

// Re-export types for backward compatibility
export type {
  WorkerHealthStatus,
  RedisHealthStatus,
  HealthStatus,
  WorkerMetrics,
};
