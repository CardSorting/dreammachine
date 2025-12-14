/**
 * Worker Health Monitoring Service
 * 
 * Provides health checks, metrics collection, and monitoring for BullMQ workers.
 * Useful for Kubernetes/Fly.io health probes and observability.
 * 
 * @module lib/workers/health
 */

import type { Worker } from 'bullmq';
import type Redis from 'ioredis';
import { createLogger } from './logger';

const logger = createLogger('health');

/**
 * Worker health status
 */
export interface WorkerHealthStatus {
  name: string;
  running: boolean;
  paused: boolean;
  concurrency: number;
}

/**
 * Redis health status
 */
export interface RedisHealthStatus {
  connected: boolean;
  status: string;
  latencyMs?: number;
  error?: string;
}

/**
 * Overall health status
 */
export interface HealthStatus {
  healthy: boolean;
  uptime: number;
  timestamp: string;
  redis: RedisHealthStatus;
  workers: WorkerHealthStatus[];
  metrics: WorkerMetrics;
}

/**
 * Worker metrics for observability
 */
export interface WorkerMetrics {
  jobsProcessed: number;
  jobsFailed: number;
  jobsActive: number;
  averageProcessingTimeMs: number;
  lastJobAt?: string;
  startedAt: string;
}

/**
 * Worker Health Service
 * Tracks worker health and metrics
 */
class WorkerHealthService {
  private workers: Map<string, Worker> = new Map();
  private redisConnection: Redis | null = null;
  private startedAt: Date = new Date();
  private jobsProcessed: number = 0;
  private jobsFailed: number = 0;
  private totalProcessingTimeMs: number = 0;
  private lastJobAt?: Date;
  private healthCheckInterval: NodeJS.Timeout | null = null;

  /**
   * Register a worker for health monitoring
   */
  registerWorker(name: string, worker: Worker): void {
    this.workers.set(name, worker);
    
    // Track job metrics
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
   */
  unregisterWorker(name: string): void {
    this.workers.delete(name);
    logger.info(`Worker unregistered from health monitoring`, { name });
  }

  /**
   * Set Redis connection for health checks
   */
  setRedisConnection(connection: Redis): void {
    this.redisConnection = connection;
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
    if (!this.redisConnection) {
      return {
        connected: false,
        status: 'no_connection',
        error: 'Redis connection not set',
      };
    }

    try {
      const startTime = Date.now();
      await this.redisConnection.ping();
      const latencyMs = Date.now() - startTime;

      return {
        connected: true,
        status: this.redisConnection.status,
        latencyMs,
      };
    } catch (error) {
      return {
        connected: false,
        status: this.redisConnection.status,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get worker health statuses
   */
  getWorkerStatuses(): WorkerHealthStatus[] {
    const statuses: WorkerHealthStatus[] = [];

    for (const [name, worker] of this.workers) {
      statuses.push({
        name,
        running: worker.isRunning(),
        paused: worker.isPaused(),
        concurrency: worker.opts.concurrency ?? 1,
      });
    }

    return statuses;
  }

  /**
   * Get metrics
   */
  getMetrics(): WorkerMetrics {
    const averageProcessingTimeMs = this.jobsProcessed > 0
      ? Math.round(this.totalProcessingTimeMs / this.jobsProcessed)
      : 0;

    // Count active jobs across all workers
    let jobsActive = 0;
    for (const worker of this.workers.values()) {
      // Use a simple check - if worker is running and not paused, it may have active jobs
      if (worker.isRunning() && !worker.isPaused()) {
        // Note: Getting exact active job count requires async call to queue
        // For simplicity, we assume each running worker has potential active jobs
        jobsActive += 1;
      }
    }

    return {
      jobsProcessed: this.jobsProcessed,
      jobsFailed: this.jobsFailed,
      jobsActive,
      averageProcessingTimeMs,
      lastJobAt: this.lastJobAt?.toISOString(),
      startedAt: this.startedAt.toISOString(),
    };
  }

  /**
   * Get overall health status
   */
  async getHealthStatus(): Promise<HealthStatus> {
    const redisHealth = await this.checkRedisHealth();
    const workerStatuses = this.getWorkerStatuses();
    const metrics = this.getMetrics();

    // System is healthy if Redis is connected and at least one worker is running
    const hasRunningWorkers = workerStatuses.some(w => w.running);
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
    this.workers.clear();
    this.redisConnection = null;
    this.jobsProcessed = 0;
    this.jobsFailed = 0;
    this.totalProcessingTimeMs = 0;
    this.lastJobAt = undefined;
    this.stopHealthLogging();
  }
}

// Singleton instance
export const workerHealthService = new WorkerHealthService();

