/**
 * Worker Transformation Utilities
 * 
 * Utility functions for transforming data structures
 * 
 * @module lib/workers/utils/transformers
 */

import type { WorkerOptions } from 'bullmq';
import type { WorkerConfig, WorkerStats, WorkerMetadata } from '../core/types';
import { WorkerLifecycleState } from '../core/types';

/**
 * Create default worker metadata
 */
export function createDefaultMetadata(queueName: string): WorkerMetadata {
  return {
    queueName,
    state: WorkerLifecycleState.INITIALIZING,
    createdAt: new Date(),
    stats: createDefaultStats(),
  };
}

/**
 * Create default worker stats
 */
export function createDefaultStats(): WorkerStats {
  return {
    jobsProcessed: 0,
    jobsFailed: 0,
    jobsActive: 0,
    totalProcessingTimeMs: 0,
    averageProcessingTimeMs: 0,
  };
}

/**
 * Merge worker options with defaults
 */
export function mergeWorkerOptions(
  base: Partial<WorkerOptions>,
  overrides?: Partial<WorkerOptions>
): WorkerOptions {
  return {
    ...base,
    ...overrides,
  } as WorkerOptions;
}

/**
 * Calculate average processing time
 */
export function calculateAverageProcessingTime(stats: WorkerStats): number {
  if (stats.jobsProcessed === 0) {
    return 0;
  }
  return Math.round(stats.totalProcessingTimeMs / stats.jobsProcessed);
}

/**
 * Update stats with job completion
 */
export function updateStatsOnJobCompletion(
  stats: WorkerStats,
  durationMs: number
): WorkerStats {
  const newStats = {
    ...stats,
    jobsProcessed: stats.jobsProcessed + 1,
    totalProcessingTimeMs: stats.totalProcessingTimeMs + durationMs,
    lastJobAt: new Date(),
  };

  return {
    ...newStats,
    averageProcessingTimeMs: calculateAverageProcessingTime(newStats),
  };
}

/**
 * Update stats with job failure
 */
export function updateStatsOnJobFailure(stats: WorkerStats): WorkerStats {
  return {
    ...stats,
    jobsFailed: stats.jobsFailed + 1,
    lastJobAt: new Date(),
  };
}

/**
 * Mask sensitive information in URLs
 */
export function maskSensitiveUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.password) {
      parsed.password = '****';
    }
    if (parsed.username && parsed.username !== 'default') {
      parsed.username = '****';
    }
    return parsed.toString();
  } catch {
    // If URL parsing fails, mask the entire string
    return url.replace(/:[^:@]+@/, ':****@');
  }
}

/**
 * Format duration in milliseconds to human-readable string
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  if (ms < 60000) {
    return `${(ms / 1000).toFixed(1)}s`;
  }
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
}
