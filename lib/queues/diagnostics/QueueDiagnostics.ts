/**
 * Queue Diagnostics
 * 
 * Diagnostic tools for debugging queue issues
 * Inspects Redis state directly to understand queue behavior
 * 
 * @module lib/queues/diagnostics/QueueDiagnostics
 */

import { getConnectionAsync } from '../../redis/core/UnifiedConnectionManager';
import type Redis from 'ioredis';

/**
 * Queue diagnostic information
 */
export interface QueueDiagnostics {
  readonly queueName: string;
  readonly exists: boolean;
  readonly keys: {
    readonly meta: string;
    readonly wait: string;
    readonly active: string;
    readonly completed: string;
    readonly failed: string;
    readonly delayed: string;
    readonly prioritized: string;
    readonly paused: string;
    readonly stalled: string;
    readonly events: string;
  };
  readonly counts: {
    readonly waiting: number;
    readonly active: number;
    readonly completed: number;
    readonly failed: number;
    readonly delayed: number;
    readonly prioritized: number;
    readonly paused: boolean;
    readonly stalled: number;
  };
  readonly meta: Record<string, string | null>;
  readonly recentJobIds: {
    readonly waiting: string[];
    readonly active: string[];
    readonly completed: string[];
    readonly failed: string[];
  };
}

/**
 * Queue Diagnostics Tool
 * Provides deep inspection of queue state in Redis
 */
export class QueueDiagnostics {
  /**
   * Get comprehensive diagnostics for a queue
   * 
   * @param queueName - Queue name to diagnose
   * @returns Diagnostic information
   */
  static async diagnose(queueName: string): Promise<QueueDiagnostics> {
    const redis = await getConnectionAsync('bullmq');
    
    const keyPrefix = `bull:${queueName}:`;
    const keys = {
      meta: `${keyPrefix}meta`,
      wait: `${keyPrefix}wait`,
      active: `${keyPrefix}active`,
      completed: `${keyPrefix}completed`,
      failed: `${keyPrefix}failed`,
      delayed: `${keyPrefix}delayed`,
      prioritized: `${keyPrefix}prioritized`,
      paused: `${keyPrefix}paused`,
      stalled: `${keyPrefix}stalled`,
      events: `${keyPrefix}events`,
    };

    // Get job counts and meta in parallel
    // Optimized: Use hgetall to check existence (returns empty object if not exists)
    // This eliminates the separate EXISTS call
    const [waiting, active, completed, failed, delayed, prioritized, paused, stalled, meta] = await Promise.all([
      redis.llen(keys.wait),
      redis.llen(keys.active),
      redis.zcard(keys.completed),
      redis.zcard(keys.failed),
      redis.zcard(keys.delayed),
      redis.zcard(keys.prioritized),
      redis.exists(keys.paused), // Keep EXISTS for paused as it's a simple boolean check
      redis.scard(keys.stalled),
      redis.hgetall(keys.meta),
    ]);
    
    // Check if queue exists (meta key should have data)
    const exists = Object.keys(meta).length > 0 ? 1 : 0;

    // Get recent job IDs (first 10 in each state)
    const [waitingJobs, activeJobs, completedJobs, failedJobs] = await Promise.all([
      redis.lrange(keys.wait, 0, 9),
      redis.lrange(keys.active, 0, 9),
      redis.zrange(keys.completed, 0, 9),
      redis.zrange(keys.failed, 0, 9),
    ]);

    return {
      queueName,
      exists: exists === 1,
      keys,
      counts: {
        waiting,
        active,
        completed,
        failed,
        delayed,
        prioritized,
        paused: paused === 1,
        stalled,
      },
      meta: meta || {},
      recentJobIds: {
        waiting: waitingJobs || [],
        active: activeJobs || [],
        completed: completedJobs || [],
        failed: failedJobs || [],
      },
    };
  }

  /**
   * Check if a queue is properly initialized
   * 
   * @param queueName - Queue name
   * @returns True if queue exists and has proper structure
   */
  static async isQueueInitialized(queueName: string): Promise<boolean> {
    try {
      const diagnostics = await this.diagnose(queueName);
      return diagnostics.exists && diagnostics.keys.meta !== null;
    } catch {
      return false;
    }
  }

  /**
   * Get all queue keys in Redis matching a pattern
   * Useful for discovering queues or checking for orphaned keys
   * 
   * @param pattern - Redis key pattern (default: "bull:*")
   * @returns Array of matching keys
   */
  static async getAllQueueKeys(pattern: string = 'bull:*'): Promise<string[]> {
    const redis = await getConnectionAsync('bullmq');
    const keys: string[] = [];
    let cursor = '0';

    do {
      const [nextCursor, foundKeys] = await redis.scan(
        cursor,
        'MATCH',
        pattern,
        'COUNT',
        '100'
      );
      cursor = nextCursor;
      keys.push(...foundKeys);
    } while (cursor !== '0');

    return keys.sort();
  }

  /**
   * Get detailed information about a specific job
   * 
   * @param queueName - Queue name
   * @param jobId - Job ID
   * @returns Job data and state
   */
  static async getJobDetails(queueName: string, jobId: string): Promise<{
    id: string;
    data: any;
    state: string | null;
    exists: boolean;
    progress?: number;
    returnValue?: any;
    failedReason?: string;
  }> {
    const redis = await getConnectionAsync('bullmq');
    const keyPrefix = `bull:${queueName}:${jobId}`;

    const [dataKey, stateKey, progressKey, returnKey, failedKey] = await Promise.all([
      redis.get(`${keyPrefix}`),
      redis.get(`${keyPrefix}:state`),
      redis.get(`${keyPrefix}:progress`),
      redis.get(`${keyPrefix}:returnvalue`),
      redis.get(`${keyPrefix}:failedReason`),
    ]);

    const exists = dataKey !== null;
    let data = null;
    let state = stateKey;

    if (dataKey) {
      try {
        data = JSON.parse(dataKey);
      } catch {
        data = dataKey;
      }
    }

    let progress: number | undefined;
    if (progressKey) {
      try {
        progress = JSON.parse(progressKey);
      } catch {
        progress = parseFloat(progressKey);
      }
    }

    let returnValue: any;
    if (returnKey) {
      try {
        returnValue = JSON.parse(returnKey);
      } catch {
        returnValue = returnKey;
      }
    }

    return {
      id: jobId,
      data,
      state,
      exists,
      progress,
      returnValue,
      failedReason: failedKey || undefined,
    };
  }

  /**
   * List all queues that exist in Redis
   * 
   * @returns Array of queue names
   */
  static async listAllQueues(): Promise<string[]> {
    const keys = await this.getAllQueueKeys('bull:*:meta');
    const queues = new Set<string>();

    for (const key of keys) {
      // Extract queue name from key like "bull:queue-name:meta"
      const match = key.match(/^bull:([^:]+):meta$/);
      if (match && match[1]) {
        queues.add(match[1]);
      }
    }

    return Array.from(queues).sort();
  }

  /**
   * Get comprehensive diagnostic report for all queues
   * 
   * @returns Diagnostic information for all queues
   */
  static async diagnoseAll(): Promise<QueueDiagnostics[]> {
    const queues = await this.listAllQueues();
    return Promise.all(queues.map((queue) => this.diagnose(queue)));
  }

  /**
   * Monitor queue activity in real-time
   * 
   * @param queueName - Queue name to monitor
   * @param durationMs - How long to monitor (default: 10000ms)
   * @returns Observable stream of queue state changes
   */
  static async monitorQueue(
    queueName: string,
    durationMs: number = 10000
  ): Promise<Array<{ timestamp: number; state: QueueDiagnostics['counts'] }>> {
    const snapshots: Array<{ timestamp: number; state: QueueDiagnostics['counts'] }> = [];
    const startTime = Date.now();
    const intervalMs = 1000; // Sample every second

    const interval = setInterval(async () => {
      try {
        const diagnostics = await this.diagnose(queueName);
        snapshots.push({
          timestamp: Date.now(),
          state: diagnostics.counts,
        });

        if (Date.now() - startTime >= durationMs) {
          clearInterval(interval);
        }
      } catch (error) {
        console.error('Error monitoring queue:', error);
      }
    }, intervalMs);

    // Wait for duration
    await new Promise((resolve) => setTimeout(resolve, durationMs));
    clearInterval(interval);

    return snapshots;
  }

  /**
   * Verify queue configuration matches expectations
   * 
   * @param queueName - Queue name
   * @returns Validation result
   */
  static async verifyConfiguration(queueName: string): Promise<{
    valid: boolean;
    issues: string[];
    metadata: Record<string, string | null>;
  }> {
    const diagnostics = await this.diagnose(queueName);
    const issues: string[] = [];

    if (!diagnostics.exists) {
      issues.push(`Queue ${queueName} does not exist in Redis`);
      return { valid: false, issues, metadata: {} };
    }

    // Check for required metadata fields
    const requiredFields = ['opts'];
    for (const field of requiredFields) {
      if (!(field in diagnostics.meta)) {
        issues.push(`Missing metadata field: ${field}`);
      }
    }

    // Check for suspicious states
    if (diagnostics.counts.stalled > 0) {
      issues.push(`${diagnostics.counts.stalled} stalled jobs detected`);
    }

    if (diagnostics.counts.failed > 100) {
      issues.push(`High number of failed jobs: ${diagnostics.counts.failed}`);
    }

    if (diagnostics.counts.waiting > 10000) {
      issues.push(`Very large waiting queue: ${diagnostics.counts.waiting} jobs`);
    }

    return {
      valid: issues.length === 0,
      issues,
      metadata: diagnostics.meta,
    };
  }
}
