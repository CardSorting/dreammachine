/**
 * Queue Manager
 * Central manager using Repository and Strategy patterns
 * Provides unified API for all queue operations
 * 
 * @module lib/queues/core/QueueManager
 */

import type { Queue, JobsOptions } from 'bullmq';
import type { JobStatusResponse } from '../types';
import type { QueueStats, CancelResult, CleanOptions } from '../repository/interfaces';
import { QueueRepository } from '../repository/QueueRepository';
import { getQueueRegistry } from './QueueRegistry';
import { getQueue } from '../factory';

/**
 * Queue Manager
 * Single entry point for all queue operations
 */
class QueueManager {
  private repositories: Map<string, QueueRepository<any, any>> = new Map();

  /**
   * Get or create a repository for a queue
   * 
   * @param queueName - Queue name
   * @returns Queue repository
   */
  private getRepository<TData = any, TResult = any>(
    queueName: string
  ): QueueRepository<TData, TResult> {
    // Return existing repository if available
    const existing = this.repositories.get(queueName);
    if (existing) {
      return existing as QueueRepository<TData, TResult>;
    }

    // Get queue instance
    const queue = getQueue<TData, TResult>(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    // Create repository
    const repository = new QueueRepository<TData, TResult>(queue, queueName);
    this.repositories.set(queueName, repository);

    return repository;
  }

  /**
   * Enqueue a job
   * Generic method that works for all queue types
   * 
   * @param queueName - Queue name
   * @param data - Job data
   * @param options - Job options
   * @returns Job ID
   */
  async enqueue<TData = any, TResult = any>(
    queueName: string,
    data: TData,
    options?: Partial<JobsOptions>
  ): Promise<string> {
    const repository = this.getRepository<TData, TResult>(queueName);
    return repository.enqueue(data, options);
  }

  /**
   * Get job status
   * Generic method that works for all queues
   * 
   * @param queueName - Queue name
   * @param jobId - Job ID
   * @returns Job status or null if not found
   */
  async getStatus<TResult = any>(
    queueName: string,
    jobId: string
  ): Promise<JobStatusResponse<TResult> | null> {
    const repository = this.getRepository<any, TResult>(queueName);
    return repository.getStatus(jobId);
  }

  /**
   * Cancel a job
   * Generic method that works for all queues
   * 
   * @param queueName - Queue name
   * @param jobId - Job ID
   * @returns Cancellation result
   */
  async cancel(
    queueName: string,
    jobId: string
  ): Promise<CancelResult> {
    const repository = this.getRepository(queueName);
    return repository.cancel(jobId);
  }

  /**
   * Get queue statistics
   * Generic method that works for all queues
   * 
   * @param queueName - Queue name
   * @returns Queue statistics
   */
  async getStats(queueName: string): Promise<QueueStats> {
    const repository = this.getRepository(queueName);
    return repository.getStats();
  }

  /**
   * Clean old jobs from a queue
   * Generic method that works for all queues
   * 
   * @param queueName - Queue name
   * @param options - Cleanup options
   * @returns Number of jobs removed
   */
  async clean(
    queueName: string,
    options: CleanOptions
  ): Promise<number> {
    const repository = this.getRepository(queueName);
    return repository.clean(options);
  }

  /**
   * Get repository for a queue (for advanced usage)
   * 
   * @param queueName - Queue name
   * @returns Queue repository
   */
  getRepositoryForQueue<TData = any, TResult = any>(
    queueName: string
  ): QueueRepository<TData, TResult> {
    return this.getRepository<TData, TResult>(queueName);
  }

  /**
   * Clear all cached repositories
   */
  clearCache(): void {
    this.repositories.clear();
  }
}

// Singleton instance
const queueManager = new QueueManager();

/**
 * Get the queue manager instance
 */
export function getQueueManager(): QueueManager {
  return queueManager;
}
