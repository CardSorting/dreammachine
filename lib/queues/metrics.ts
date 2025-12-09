/**
 * Queue metrics interface
 */
export interface QueueMetrics {
  /**
   * Queue name
   */
  queueName: string;

  /**
   * Number of waiting jobs
   */
  waiting: number;

  /**
   * Number of active jobs
   */
  active: number;

  /**
   * Number of completed jobs
   */
  completed: number;

  /**
   * Number of failed jobs
   */
  failed: number;

  /**
   * Number of delayed jobs
   */
  delayed: number;

  /**
   * Number of paused jobs
   */
  paused: number;

  /**
   * Timestamp when metrics were collected
   */
  timestamp: number;
}

/**
 * Worker metrics interface
 */
export interface WorkerMetrics {
  /**
   * Worker name (queue name)
   */
  workerName: string;

  /**
   * Number of active jobs being processed
   */
  active: number;

  /**
   * Worker concurrency setting
   */
  concurrency: number;

  /**
   * Timestamp when metrics were collected
   */
  timestamp: number;
}

/**
 * System health metrics
 */
export interface SystemHealthMetrics {
  /**
   * Redis connection health
   */
  redis: {
    healthy: boolean;
    error?: string;
    latency?: number;
  };

  /**
   * Queue health metrics
   */
  queues: QueueMetrics[];

  /**
   * Worker health metrics
   */
  workers: WorkerMetrics[];

  /**
   * Overall system health
   */
  healthy: boolean;

  /**
   * Timestamp when metrics were collected
   */
  timestamp: number;
}

/**
 * Metrics collector interface
 * Allows for different metric backends (console, Prometheus, etc.)
 */
export interface MetricsCollector {
  /**
   * Collect queue metrics
   */
  collectQueueMetrics(queueName: string): Promise<QueueMetrics | null>;

  /**
   * Collect worker metrics
   */
  collectWorkerMetrics(workerName: string): Promise<WorkerMetrics | null>;

  /**
   * Collect system health metrics
   */
  collectSystemHealth(): Promise<SystemHealthMetrics>;

  /**
   * Emit a metric event
   */
  emit(event: string, data: Record<string, any>): void;
}

import { healthCheck } from '../redis/connection';
import { getQueue, getQueueNames } from './factory';
import { getWorkerNames, getWorkerRegistryEntry } from './workerFactory';

/**
 * Console-based metrics collector
 * Logs metrics to console (default implementation)
 */
export class ConsoleMetricsCollector implements MetricsCollector {
  async collectQueueMetrics(queueName: string): Promise<QueueMetrics | null> {
    try {
      const queue = getQueue(queueName);
      if (!queue) {
        return null;
      }

      // Use native BullMQ getJobCounts() for better efficiency
      const [counts, isPaused] = await Promise.all([
        queue.getJobCounts(),
        queue.isPaused(),
      ]);
      
      const paused = isPaused ? 1 : 0;
      
      const waiting = counts.waiting || 0;
      const active = counts.active || 0;
      const completed = counts.completed || 0;
      const failed = counts.failed || 0;
      const delayed = counts.delayed || 0;

      return {
        queueName,
        waiting,
        active,
        completed,
        failed,
        delayed,
        paused,
        timestamp: Date.now(),
      };
    } catch {
      return null;
    }
  }

  async collectWorkerMetrics(workerName: string): Promise<WorkerMetrics | null> {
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
    } catch {
      return null;
    }
  }

  async collectSystemHealth(): Promise<SystemHealthMetrics> {
    const redisHealth = await healthCheck();
    const queueNames = getQueueNames();
    const workerNames = getWorkerNames();

    const queues: QueueMetrics[] = [];
    for (const queueName of queueNames) {
      const metrics = await this.collectQueueMetrics(queueName);
      if (metrics) {
        queues.push(metrics);
      }
    }

    const workers: WorkerMetrics[] = [];
    for (const workerName of workerNames) {
      const metrics = await this.collectWorkerMetrics(workerName);
      if (metrics) {
        workers.push(metrics);
      }
    }

    return {
      redis: {
        healthy: redisHealth.healthy,
        error: redisHealth.error,
      },
      queues,
      workers,
      healthy: redisHealth.healthy && queues.length > 0,
      timestamp: Date.now(),
    };
  }

  emit(event: string, data: Record<string, any>): void {
    console.log(`[Metrics] ${event}:`, JSON.stringify(data, null, 2));
  }
}

/**
 * Default metrics collector instance
 */
let metricsCollector: MetricsCollector = new ConsoleMetricsCollector();

/**
 * Set the metrics collector
 */
export function setMetricsCollector(collector: MetricsCollector): void {
  metricsCollector = collector;
}

/**
 * Get the current metrics collector
 */
export function getMetricsCollector(): MetricsCollector {
  return metricsCollector;
}

/**
 * Collect queue metrics
 */
export async function collectQueueMetrics(queueName: string): Promise<QueueMetrics | null> {
  return metricsCollector.collectQueueMetrics(queueName);
}

/**
 * Collect worker metrics
 */
export async function collectWorkerMetrics(workerName: string): Promise<WorkerMetrics | null> {
  return metricsCollector.collectWorkerMetrics(workerName);
}

/**
 * Collect system health metrics
 */
export async function collectSystemHealth(): Promise<SystemHealthMetrics> {
  return metricsCollector.collectSystemHealth();
}

/**
 * Emit a metric event
 */
export function emitMetric(event: string, data: Record<string, any>): void {
  metricsCollector.emit(event, data);
}

