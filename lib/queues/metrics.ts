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

import { getUnifiedMonitoring } from './monitoring/UnifiedQueueMonitoring';
import { getQueueNames } from './factory';
import { getWorkerNames, getWorkerRegistryEntry } from './workerFactory';

/**
 * Console-based metrics collector
 * Logs metrics to console (default implementation)
 * Uses UnifiedQueueMonitoring internally to eliminate duplication
 */
export class ConsoleMetricsCollector implements MetricsCollector {
  private readonly monitoring = getUnifiedMonitoring();

  async collectQueueMetrics(queueName: string): Promise<QueueMetrics | null> {
    return this.monitoring.getQueueMetrics(queueName);
  }

  async collectWorkerMetrics(workerName: string): Promise<WorkerMetrics | null> {
    return this.monitoring.getWorkerMetrics(workerName);
  }

  async collectSystemHealth(): Promise<SystemHealthMetrics> {
    return this.monitoring.collectSystemHealth();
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

