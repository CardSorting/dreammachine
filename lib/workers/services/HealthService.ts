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
 * Get system resource usage (memory, CPU)
 * Fly.io-compatible resource monitoring
 */
function getResourceUsage(): {
  memory: {
    used: number; // bytes
    total: number; // bytes (if available)
    percentage: number; // 0-100 (if total available)
    rss: number; // Resident Set Size in bytes
    heapUsed: number; // bytes
    heapTotal: number; // bytes
    external: number; // bytes
  };
  cpu: {
    usage: NodeJS.CpuUsage | null;
  };
  platform: {
    isFlyIO: boolean;
    isCloudRun?: boolean;
    region?: string;
    machineId?: string;
    cloudRunService?: string;
    cloudRunRevision?: string;
  };
} {
  const memUsage = process.memoryUsage();
  const cpuUsage = process.cpuUsage();
  
  // Detect platform environment
  const isFlyIO = !!(
    process.env.FLY_APP_NAME ||
    process.env.FLY_REGION ||
    process.env.FLY_MACHINE_ID
  );
  
  const isCloudRun = !!(
    process.env.K_SERVICE ||
    process.env.K_REVISION ||
    process.env.K_CONFIGURATION
  );
  
  // On Fly.io and Cloud Run, we can get memory limits from environment or cgroup
  // For now, we'll use RSS as the primary metric
  const memory = {
    used: memUsage.rss,
    total: 0, // Will be 0 if not available
    percentage: 0, // Will be 0 if total not available
    rss: memUsage.rss,
    heapUsed: memUsage.heapUsed,
    heapTotal: memUsage.heapTotal,
    external: memUsage.external,
  };
  
  // Try to get memory limit from Fly.io environment or cgroup
  // Fly.io sets memory limits via cgroups, but we can't easily read them from Node.js
  // We'll log the RSS which is what Fly.io monitors
  
  return {
    memory,
    cpu: {
      usage: cpuUsage,
    },
    platform: {
      isFlyIO,
      isCloudRun,
      region: process.env.FLY_REGION,
      machineId: process.env.FLY_MACHINE_ID,
      cloudRunService: isCloudRun ? process.env.K_SERVICE : undefined,
      cloudRunRevision: isCloudRun ? process.env.K_REVISION : undefined,
    },
  };
}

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
    const resources = getResourceUsage();

    // System is healthy if Redis is connected and at least one worker is running
    const hasRunningWorkers = workerStatuses.some(
      (w) => w.state === WorkerLifecycleState.RUNNING && w.running
    );
    
    // Check memory usage - warn if RSS exceeds 80% of typical Fly.io limits
    // For shared-cpu-1x with 1GB, that's ~800MB RSS
    const memoryLimitMB = parseInt(process.env.FLY_MEMORY_LIMIT_MB || '1024', 10);
    const memoryUsageMB = resources.memory.rss / (1024 * 1024);
    const memoryWarningThreshold = memoryLimitMB * 0.8;
    const memoryCritical = memoryUsageMB > memoryLimitMB * 0.95;
    
    // System is unhealthy if memory is critically high
    const healthy = redisHealth.connected && hasRunningWorkers && !memoryCritical;

    const result: HealthCheckResult = {
      healthy,
      uptime: Math.floor((Date.now() - this.startedAt.getTime()) / 1000),
      timestamp: new Date().toISOString(),
      redis: redisHealth,
      workers: workerStatuses,
      metrics,
      // Add resource information for Fly.io monitoring
      ...(resources.platform.isFlyIO ? {
        resources: {
          memory: {
            rssMB: Math.round(memoryUsageMB * 100) / 100,
            heapUsedMB: Math.round(resources.memory.heapUsed / (1024 * 1024) * 100) / 100,
            heapTotalMB: Math.round(resources.memory.heapTotal / (1024 * 1024) * 100) / 100,
            limitMB: memoryLimitMB,
            warning: memoryUsageMB > memoryWarningThreshold,
            critical: memoryCritical,
          },
          platform: resources.platform,
        },
      } : {}),
    };
    
    // Log memory warnings
    if (memoryUsageMB > memoryWarningThreshold) {
      logger.warn('High memory usage detected', {
        rssMB: memoryUsageMB,
        limitMB: memoryLimitMB,
        percentage: Math.round((memoryUsageMB / memoryLimitMB) * 100),
        critical: memoryCritical,
      });
    }

    return result;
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
        const resources = getResourceUsage();
        const memoryMB = Math.round(resources.memory.rss / (1024 * 1024) * 100) / 100;
        
        const logData: Record<string, any> = {
          healthy: status.healthy,
          uptime: status.uptime,
          redis: status.redis.connected ? 'connected' : 'disconnected',
          workers: status.workers.length,
          jobsProcessed: status.metrics.jobsProcessed,
          jobsFailed: status.metrics.jobsFailed,
          memoryMB,
        };
        
        // Add Fly.io-specific information
        if (resources.platform.isFlyIO) {
          logData.platform = 'fly.io';
          logData.region = resources.platform.region;
          if (status.resources) {
            logData.memoryWarning = status.resources.memory.warning;
            logData.memoryCritical = status.resources.memory.critical;
          }
        }
        
        logger.info('Health check', logData);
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
