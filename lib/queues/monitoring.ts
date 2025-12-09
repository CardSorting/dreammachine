import { healthCheck } from '../redis/connection';
import { getQueue, getQueueNames, getQueueRegistryEntry } from './factory';
import { getWorker, getWorkerNames, getWorkerRegistryEntry } from './workerFactory';
import {
  collectSystemHealth,
  emitMetric,
  type QueueMetrics,
  type WorkerMetrics,
  type SystemHealthMetrics,
} from './metrics';
import { formatErrorForLogging } from './errors';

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
 * Perform comprehensive health check for queue system
 * 
 * Checks both Redis connectivity and all queue statistics
 * 
 * @returns Health check result
 */
export async function checkQueueHealth(): Promise<QueueHealthCheck> {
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
    emitMetric('health_check_error', {
      component: 'redis',
      error: formatErrorForLogging(err),
    });
  }

  // Check all queues
  const queueNames = getQueueNames();
  for (const queueName of queueNames) {
    try {
      const queue = getQueue(queueName);
      if (!queue) {
        result.queues.push({
          name: queueName,
          healthy: false,
          error: 'Queue not found',
        });
        result.healthy = false;
        continue;
      }

      const [waiting, active, completed, failed, delayed, isPaused] = await Promise.all([
        queue.getWaitingCount(),
        queue.getActiveCount(),
        queue.getCompletedCount(),
        queue.getFailedCount(),
        queue.getDelayedCount(),
        queue.isPaused(),
      ]);
      
      const paused = isPaused ? 1 : 0;

      result.queues.push({
        name: queueName,
        healthy: true,
        stats: {
          waiting,
          active,
          completed,
          failed,
          delayed,
          paused,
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
      emitMetric('health_check_error', {
        component: 'queue',
        queueName,
        error: formatErrorForLogging(err),
      });
    }
  }

  return result;
}

/**
 * Get queue metrics for a specific queue
 */
export async function getQueueMetrics(queueName: string): Promise<QueueMetrics | null> {
  try {
    const queue = getQueue(queueName);
    if (!queue) {
      return null;
    }

    const [waiting, active, completed, failed, delayed, isPaused] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
      queue.isPaused(),
    ]);
    
    const paused = isPaused ? 1 : 0;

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
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    emitMetric('metrics_collection_error', {
      component: 'queue',
      queueName,
      error: formatErrorForLogging(err),
    });
    return null;
  }
}

/**
 * Get worker metrics for a specific worker
 */
export async function getWorkerMetrics(workerName: string): Promise<WorkerMetrics | null> {
  try {
    const entry = getWorkerRegistryEntry(workerName);
    if (!entry) {
      return null;
    }

    const { worker, config } = entry;
    const isRunning = worker.isRunning();

    return {
      workerName,
      active: isRunning ? config.concurrency : 0,
      concurrency: config.concurrency,
      timestamp: Date.now(),
    };
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    emitMetric('metrics_collection_error', {
      component: 'worker',
      workerName,
      error: formatErrorForLogging(err),
    });
    return null;
  }
}

/**
 * Get detailed queue statistics for a specific queue
 * 
 * @param queueName - Name of the queue
 * @returns Queue statistics with additional metadata
 */
export async function getDetailedQueueStats(queueName: string = 'story-generation') {
  try {
    const queue = getQueue(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    const [waiting, active, completed, failed, delayed, isPaused] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
      queue.isPaused(),
    ]);
    
    const paused = isPaused ? 1 : 0;

    // Get additional job details
    const jobs = await queue.getJobs(['waiting', 'active'], 0, 100);

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      paused,
      jobs: {
        waiting: jobs.filter((j: any) => j.opts.delay).length,
        active: jobs.filter((j: any) => !j.opts.delay).length,
        total: jobs.length,
      },
      timestamp: Date.now(),
    };
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    emitMetric('stats_collection_error', {
      queueName,
      error: formatErrorForLogging(err),
    });
    throw new Error(
      `Failed to get queue statistics: ${err.message}`
    );
  }
}

/**
 * Get all queue statistics
 */
export async function getAllQueueStats() {
  const queueNames = getQueueNames();
  const stats: Record<string, Awaited<ReturnType<typeof getDetailedQueueStats>>> = {};

  for (const queueName of queueNames) {
    try {
      stats[queueName] = await getDetailedQueueStats(queueName);
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      emitMetric('stats_collection_error', {
        queueName,
        error: formatErrorForLogging(err),
      });
    }
  }

  return stats;
}

/**
 * Log queue metrics for monitoring
 * Uses structured logging with metrics emission
 */
export async function logQueueMetrics(): Promise<void> {
  try {
    const health = await checkQueueHealth();
    const systemHealth = await collectSystemHealth();

    // Structured log output
    const logData = {
      timestamp: new Date().toISOString(),
      healthy: health.healthy,
      redis: {
        healthy: health.redis.healthy,
        error: health.redis.error,
        latency: health.redis.latency,
      },
      queues: health.queues.map((q) => ({
        name: q.name,
        healthy: q.healthy,
        stats: q.stats,
        error: q.error,
      })),
      system: {
        queueCount: getQueueNames().length,
        workerCount: getWorkerNames().length,
      },
    };

    console.log('📊 Queue Metrics:', JSON.stringify(logData, null, 2));

    // Emit metrics
    emitMetric('queue_metrics', logData);

    // Emit health status
    emitMetric('health_status', {
      healthy: health.healthy,
      timestamp: Date.now(),
    });
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    const errorData = formatErrorForLogging(err);
    console.error('❌ Failed to log queue metrics:', errorData);
    emitMetric('metrics_logging_error', {
      error: errorData,
    });
  }
}

/**
 * Get system health metrics
 */
export async function getSystemHealth(): Promise<SystemHealthMetrics> {
  return collectSystemHealth();
}
