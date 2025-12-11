/**
 * Queue Monitoring
 * Re-exports from UnifiedQueueMonitoring for convenience
 */

export {
  getUnifiedMonitoring,
  type QueueHealthCheck,
} from './monitoring/UnifiedQueueMonitoring';
import { getUnifiedMonitoring } from './monitoring/UnifiedQueueMonitoring';
import { emitMetric } from './metrics';
import { formatErrorForLogging } from './errors';
import { getQueueNames, getWorkerNames } from './factory';
import type { QueueMetrics, WorkerMetrics, SystemHealthMetrics } from './metrics';

const monitoring = getUnifiedMonitoring();

/**
 * Queue health check result
 */
export type { QueueHealthCheck } from './monitoring/UnifiedQueueMonitoring';

/**
 * Perform comprehensive health check for queue system
 */
export async function checkQueueHealth() {
  return monitoring.checkQueueHealth();
}

/**
 * Get queue metrics for a specific queue
 */
export async function getQueueMetrics(queueName: string): Promise<QueueMetrics | null> {
  return monitoring.getQueueMetrics(queueName);
}

/**
 * Get worker metrics for a specific worker
 */
export async function getWorkerMetrics(workerName: string): Promise<WorkerMetrics | null> {
  return monitoring.getWorkerMetrics(workerName);
}

/**
 * Get detailed queue statistics for a specific queue
 */
export async function getDetailedQueueStats(queueName: string = 'story-generation') {
  return monitoring.getDetailedQueueStats(queueName);
}

/**
 * Get all queue statistics
 */
export async function getAllQueueStats() {
  return monitoring.getAllQueueStats();
}

/**
 * Log queue metrics for monitoring
 */
export async function logQueueMetrics(): Promise<void> {
  try {
    const health = await monitoring.checkQueueHealth();
    const systemHealth = await monitoring.collectSystemHealth();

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

    emitMetric('queue_metrics', logData);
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
  return monitoring.collectSystemHealth();
}
