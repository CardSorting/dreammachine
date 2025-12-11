/**
 * Queue Registry
 * Central registry for tracking all queues with metadata and health status
 * Provides auto-discovery and centralized queue management
 * 
 * @module lib/queues/core/QueueRegistry
 */

import type { Queue } from 'bullmq';
import type { QueueConfig } from '../config';
import type { QueueMetadata, QueueHealthStatus } from './QueueMetadata';
import { getQueue } from '../factory';

/**
 * Queue factory function type
 */
type QueueFactory<TData = any, TResult = any> = () => Queue<TData, TResult>;

/**
 * Queue Registry
 * Singleton registry for all queues in the system
 */
class QueueRegistry {
  private metadata: Map<string, QueueMetadata> = new Map();
  private factories: Map<string, QueueFactory> = new Map();

  /**
   * Register a queue with metadata
   * 
   * @param name - Queue name
   * @param config - Queue configuration
   * @param factory - Factory function to create/get the queue
   * @param metadata - Additional metadata
   */
  register<TData = any, TResult = any>(
    name: string,
    config: QueueConfig,
    factory: QueueFactory<TData, TResult>,
    metadata?: Partial<QueueMetadata>
  ): void {
    const queueMetadata: QueueMetadata = {
      name,
      config,
      active: true,
      registeredAt: Date.now(),
      ...metadata,
    };

    this.metadata.set(name, queueMetadata);
    this.factories.set(name, factory as QueueFactory);

    console.log(`📋 Queue registered: ${name}`);
  }

  /**
   * Get a queue by name
   * 
   * @param name - Queue name
   * @returns Queue instance or null if not found
   */
  getQueue<TData = any, TResult = any>(name: string): Queue<TData, TResult> | null {
    const factory = this.factories.get(name);
    if (!factory) {
      return null;
    }

    try {
      return factory() as Queue<TData, TResult>;
    } catch (error) {
      console.error(`Failed to get queue ${name}:`, error);
      return null;
    }
  }

  /**
   * Get queue metadata
   * 
   * @param name - Queue name
   * @returns Queue metadata or undefined if not found
   */
  getMetadata(name: string): QueueMetadata | undefined {
    return this.metadata.get(name);
  }

  /**
   * Get all registered queues
   * 
   * @returns Array of queue metadata
   */
  getAllQueues(): QueueMetadata[] {
    return Array.from(this.metadata.values());
  }

  /**
   * Get all registered queue names
   * 
   * @returns Array of queue names
   */
  getQueueNames(): string[] {
    return Array.from(this.metadata.keys());
  }

  /**
   * Check if a queue is registered
   * 
   * @param name - Queue name
   * @returns True if registered
   */
  isRegistered(name: string): boolean {
    return this.metadata.has(name);
  }

  /**
   * Get health status for all queues
   * 
   * @returns Array of health statuses
   */
  async getHealthStatus(): Promise<QueueHealthStatus[]> {
    const statuses: QueueHealthStatus[] = [];

    for (const [name, metadata] of this.metadata.entries()) {
      try {
        const queue = this.getQueue(name);
        if (!queue) {
          statuses.push({
            name,
            healthy: false,
            error: 'Queue not found',
            timestamp: Date.now(),
          });
          continue;
        }

        // Get queue statistics
        const [counts, isPaused] = await Promise.all([
          queue.getJobCounts(),
          queue.isPaused(),
        ]);

        const paused = isPaused ? 1 : 0;

        statuses.push({
          name,
          healthy: true,
          stats: {
            waiting: counts.waiting || 0,
            active: counts.active || 0,
            completed: counts.completed || 0,
            failed: counts.failed || 0,
            delayed: counts.delayed || 0,
            paused,
          },
          timestamp: Date.now(),
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        statuses.push({
          name,
          healthy: false,
          error: errorMessage,
          timestamp: Date.now(),
        });
      }
    }

    return statuses;
  }

  /**
   * Unregister a queue
   * 
   * @param name - Queue name
   */
  unregister(name: string): void {
    this.metadata.delete(name);
    this.factories.delete(name);
    console.log(`🗑️ Queue unregistered: ${name}`);
  }

  /**
   * Clear all registrations
   */
  clear(): void {
    this.metadata.clear();
    this.factories.clear();
    console.log('🧹 Queue registry cleared');
  }
}

// Singleton instance
const queueRegistry = new QueueRegistry();

/**
 * Get the queue registry instance
 */
export function getQueueRegistry(): QueueRegistry {
  return queueRegistry;
}
