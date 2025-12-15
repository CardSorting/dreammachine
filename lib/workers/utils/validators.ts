/**
 * Worker Validation Utilities
 * 
 * Centralized validation functions for worker configuration and state
 * 
 * @module lib/workers/utils/validators
 */

import type { WorkerOptions } from 'bullmq';
import type { WorkerConfig, ConnectionConfig } from '../core/types';

/**
 * Validate worker configuration
 */
export function validateWorkerConfig(config: WorkerConfig): void {
  if (!config.queueName || typeof config.queueName !== 'string') {
    throw new Error('Worker config: queueName must be a non-empty string');
  }

  if (!config.processor || typeof config.processor !== 'function') {
    throw new Error('Worker config: processor must be a function');
  }
}

/**
 * Validate connection configuration
 */
export function validateConnectionConfig(config: ConnectionConfig): void {
  if (!config.redisUrl || typeof config.redisUrl !== 'string') {
    throw new Error('Connection config: redisUrl must be a non-empty string');
  }

  if (config.timeoutMs !== undefined && config.timeoutMs < 0) {
    throw new Error('Connection config: timeoutMs must be non-negative');
  }

  if (config.retryAttempts !== undefined && config.retryAttempts < 0) {
    throw new Error('Connection config: retryAttempts must be non-negative');
  }

  if (config.retryDelayMs !== undefined && config.retryDelayMs < 0) {
    throw new Error('Connection config: retryDelayMs must be non-negative');
  }
}

/**
 * Validate worker options
 */
export function validateWorkerOptions(options: Partial<WorkerOptions>): void {
  if (options.concurrency !== undefined) {
    if (!Number.isInteger(options.concurrency) || options.concurrency < 1) {
      throw new Error('Worker options: concurrency must be a positive integer');
    }
  }

  if (options.maxStalledCount !== undefined) {
    if (!Number.isInteger(options.maxStalledCount) || options.maxStalledCount < 0) {
      throw new Error('Worker options: maxStalledCount must be a non-negative integer');
    }
  }

  if (options.lockDuration !== undefined) {
    if (typeof options.lockDuration !== 'number' || options.lockDuration < 0) {
      throw new Error('Worker options: lockDuration must be a non-negative number');
    }
  }
}

/**
 * Validate Redis URL format
 */
export function validateRedisUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'redis:' || parsed.protocol === 'rediss:';
  } catch {
    return false;
  }
}
