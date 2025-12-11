/**
 * Unified Queue Monitoring
 * Consolidates monitoring.ts and metrics.ts into single unified system
 * Eliminates duplicate getJobCounts patterns
 * 
 * @module lib/queues/monitoring/UnifiedQueueMonitoring
 */

import { healthCheck } from '../../redis/server';
import { getQueueManager } from '../core/QueueManager';
import { getQueueNames } from '../factory';
import { getWorkerNames, getWorkerRegistryEntry } from '../workerFactory';
import { formatErrorForLogging } from '../errors';
import type {
  QueueMetrics,
  WorkerMetrics,
  SystemHealthMetrics,
  MetricsCollector,
} from '../metrics';

/**
 * Queue health check result
 */
export interface QueueHealthCheck {
  healthy: boolean;
  redis: {
    healthy: boolean;
    error?: string;
    latency?: number;
  };
  queues: Array<{
    name: string;
    healthy: boolean;
    stats?: {
      waiting: number;
      active: number;
      completed: number;
      failed: number;
      delayed: number;
      paused: number;
    };
    error?: string;
  }>;
}

/**
 * Unified Queue Monitoring
 * Single implementation for all queue metrics and health checking
 */
export class UnifiedQueueMonitoring {
  private readonly queueManager = getQueueManager();

  /**
   * Get queue metrics for a specific queue
   * Uses QueueRepository to eliminate duplicate getJobCounts patterns
   * 
   * @param queueName - Queue name
   * @returns Queue metrics or null if not found
   */
  async getQueueMetrics(queueName: string): Promise<QueueMetrics | null> {
    try {
      const stats = await this.queueManager.getStats(queueName);
      return {
        queueName,
        waiting: stats.waiting,
        active: stats.active,
        completed: stats.completed,
        failed: stats.failed,
        delayed: stats.delayed,
        paused: stats.paused,
        timestamp: stats.timestamp,
      };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      console.error(`Failed to get queue metrics for ${queueName}:`, err);
      return null;
    }
  }

  /**
   * Get worker metrics for a specific worker
   * 
   * @param workerName - Worker name
   * @returns Worker metrics or null if not found
   */
  async getWorkerMetrics(workerName: string): Promise<WorkerMetrics | null> {
    try {
      const entry = getWorkerRegistryEntry(workerName);
      if (!entry) {
        return null;
      }

      const { worker, config } = entry;
      const isRunning = worker.isRunning();

      return {
        workerName,
        active: isRunning ? (config.concurrency ?? 0) : 0,
        concurrency: config.concurrency ?? 0,
        timestamp: Date.now(),
      };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      console.error(`Failed to get worker metrics for ${workerName}:`, err);
      return null;
    }
  }

  /**
   * Collect system health metrics
   * 
   * @returns System health metrics
   */
  async collectSystemHealth(): Promise<SystemHealthMetrics> {
    const redisHealth = await healthCheck();
    const queueNames = getQueueNames();
    const workerNames = getWorkerNames();

    const queues: QueueMetrics[] = [];
    for (const queueName of queueNames) {
      const metrics = await this.getQueueMetrics(queueName);
      if (metrics) {
        queues.push(metrics);
      }
    }

    const workers: WorkerMetrics[] = [];
    for (const workerName of workerNames) {
      const metrics = await this.getWorkerMetrics(workerName);
      if (metrics) {
        workers.push(metrics);
      }
    }

    return {
      redis: {
        healthy: redisHealth.healthy,
        error: redisHealth.error,
        latency: redisHealth.latency,
      },
      queues,
      workers,
      healthy: redisHealth.healthy && queues.length > 0,
      timestamp: Date.now(),
    };
  }

  /**
   * Perform comprehensive health check for queue system
   * 
   * @returns Health check result
   */
  async checkQueueHealth(): Promise<QueueHealthCheck> {
    const result: QueueHealthCheck = {
      healthy: true,
      redis: { healthy: false },
      queues: [],
    };

    // Check Redis health
    try {
      const redisHealth = await healthCheck();
      result.redis = {
        healthy: redisHealth.healthy,
        error: redisHealth.error,
        latency: redisHealth.latency,
      };
      if (!redisHealth.healthy) {
        result.healthy = false;
      }
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      result.redis = {
        healthy: false,
        error: err.message,
      };
      result.healthy = false;
    }

    // Check all queues using unified metrics
    const queueNames = getQueueNames();
    for (const queueName of queueNames) {
      try {
        const metrics = await this.getQueueMetrics(queueName);
        if (!metrics) {
          result.queues.push({
            name: queueName,
            healthy: false,
            error: 'Queue not found or metrics unavailable',
          });
          result.healthy = false;
          continue;
        }

        result.queues.push({
          name: queueName,
          healthy: true,
          stats: {
            waiting: metrics.waiting,
            active: metrics.active,
            completed: metrics.completed,
            failed: metrics.failed,
            delayed: metrics.delayed,
            paused: metrics.paused,
          },
        });
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        result.queues.push({
          name: queueName,
          healthy: false,
          error: err.message,
        });
        result.healthy = false;
      }
    }

    return result;
  }

  /**
   * Get detailed queue statistics
   * 
   * @param queueName - Queue name
   * @returns Detailed queue statistics
   */
  async getDetailedQueueStats(queueName: string) {
    const stats = await this.queueManager.getStats(queueName);
    const queue = this.queueManager.getRepositoryForQueue(queueName).queue;

    // Get additional job details
    const jobs = await queue.getJobs(['waiting', 'active'], 0, 100);

    return {
      waiting: stats.waiting,
      active: stats.active,
      completed: stats.completed,
      failed: stats.failed,
      delayed: stats.delayed,
      paused: stats.paused,
      jobs: {
        waiting: jobs.filter((j: any) => j.opts.delay).length,
        active: jobs.filter((j: any) => !j.opts.delay).length,
        total: jobs.length,
      },
      timestamp: stats.timestamp,
    };
  }

  /**
   * Get all queue statistics
   * 
   * @returns Map of queue name to detailed statistics
   */
  async getAllQueueStats() {
    const queueNames = getQueueNames();
    const stats: Record<string, Awaited<ReturnType<typeof this.getDetailedQueueStats>>> = {};

    for (const queueName of queueNames) {
      try {
        stats[queueName] = await this.getDetailedQueueStats(queueName);
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        console.error(`Failed to get stats for ${queueName}:`, err);
      }
    }

    return stats;
  }
}

// Singleton instance
let monitoringInstance: UnifiedQueueMonitoring | null = null;

/**
 * Get the unified monitoring instance
 */
export function getUnifiedMonitoring(): UnifiedQueueMonitoring {
  if (!monitoringInstance) {
    monitoringInstance = new UnifiedQueueMonitoring();
  }
  return monitoringInstance;
}
