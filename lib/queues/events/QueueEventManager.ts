/**
 * Queue Event Manager
 * 
 * Centralized event handling for queue lifecycle events
 * Separates event concerns from queue creation logic
 * 
 * @module lib/queues/events/QueueEventManager
 */

import type { Queue, Job } from 'bullmq';
import { getLogger, getMetrics } from '../observability';
import type { MetricEventType } from '../observability/interfaces';

/**
 * Queue event types
 */
export type QueueEventType =
  | 'error'
  | 'waiting'
  | 'active'
  | 'progress'
  | 'completed'
  | 'failed'
  | 'stalled'
  | 'paused'
  | 'resumed'
  | 'cleaned'
  | 'removed';

/**
 * Event handler function type
 */
export type QueueEventHandler = (event: QueueEventType, data: any) => void;

/**
 * Queue Event Manager
 * Manages all queue event listeners with observability integration
 */
export class QueueEventManager {
  private readonly logger = getLogger();
  private readonly metrics = getMetrics();
  private readonly handlers: Map<string, Set<QueueEventHandler>> = new Map();

  /**
   * Set up event listeners for a queue
   * Uses type assertions to work with BullMQ's event system
   * 
   * @param queue - BullMQ queue instance
   * @param queueName - Queue name for logging
   */
  setupQueueEvents(queue: Queue, queueName: string): void {
    // Type assertion for BullMQ events that aren't fully typed
    const queueAny = queue as any;
    // Error handling
    queue.on('error', (error: Error) => {
      this.handleEvent('error', { queueName, error });
      this.logger.error(`Queue error [${queueName}]`, error);
      this.metrics.emit({
        event: 'job.failed' as MetricEventType,
        queueName,
        tags: { error: true },
        timestamp: Date.now(),
      });
    });

    // Job lifecycle events - using type assertions for BullMQ event compatibility
    queue.on('waiting', (job: Job) => {
      const jobId = job?.id || String(job);
      this.handleEvent('waiting', { queueName, jobId });
      this.logger.debug(`Job waiting [${queueName}]: ${jobId}`);
    });

    queueAny.on('active', (job: Job) => {
      const jobId = job?.id || String(job);
      this.handleEvent('active', { queueName, jobId });
      this.metrics.emit({
        event: 'job.enqueued' as MetricEventType,
        queueName,
        jobId,
        timestamp: Date.now(),
      });
    });

    queueAny.on('progress', (job: Job, progress: number | object) => {
      const jobId = job?.id || String(job);
      const progressValue = typeof progress === 'number' ? progress : 0;
      this.handleEvent('progress', { queueName, jobId, progress: progressValue });
      this.metrics.gauge(`queue.${queueName}.job.progress`, progressValue, { jobId });
    });

    queueAny.on('completed', (job: Job) => {
      const jobId = job?.id || String(job);
      this.handleEvent('completed', { queueName, jobId });
      this.metrics.emit({
        event: 'job.completed' as MetricEventType,
        queueName,
        jobId,
        timestamp: Date.now(),
      });
    });

    queueAny.on('failed', (job: Job, error: Error) => {
      const jobId = job?.id || String(job);
      this.handleEvent('failed', { queueName, jobId, error });
      this.logger.error(`Job failed [${queueName}]: ${jobId}`, error);
      this.metrics.emit({
        event: 'job.failed' as MetricEventType,
        queueName,
        jobId,
        tags: { error: error?.message },
        timestamp: Date.now(),
      });
    });

    queueAny.on('stalled', (jobId: string) => {
      this.handleEvent('stalled', { queueName, jobId });
      this.logger.warn(`Job stalled [${queueName}]: ${jobId}`);
    });

    // Queue control events
    queue.on('paused', () => {
      this.handleEvent('paused', { queueName });
      this.logger.info(`Queue paused [${queueName}]`);
      this.metrics.emit({
        event: 'queue.paused' as MetricEventType,
        queueName,
        timestamp: Date.now(),
      });
    });

    queue.on('resumed', () => {
      this.handleEvent('resumed', { queueName });
      this.logger.info(`Queue resumed [${queueName}]`);
      this.metrics.emit({
        event: 'queue.resumed' as MetricEventType,
        queueName,
        timestamp: Date.now(),
      });
    });

    queueAny.on('cleaned', (jobs: Job[], type: string) => {
      this.handleEvent('cleaned', { queueName, count: jobs.length, type });
      this.logger.info(`Queue cleaned [${queueName}]: ${jobs.length} ${type} jobs`);
      this.metrics.emit({
        event: 'queue.cleaned' as MetricEventType,
        queueName,
        value: jobs.length,
        tags: { type },
        timestamp: Date.now(),
      });
    });

    queueAny.on('removed', (job: Job) => {
      const jobId = job?.id || String(job);
      this.handleEvent('removed', { queueName, jobId });
    });
  }

  /**
   * Register a custom event handler
   * 
   * @param eventType - Event type to listen for
   * @param handler - Handler function
   */
  on(eventType: QueueEventType, handler: QueueEventHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, new Set());
    }
    this.handlers.get(eventType)!.add(handler);
  }

  /**
   * Remove an event handler
   * 
   * @param eventType - Event type
   * @param handler - Handler function to remove
   */
  off(eventType: QueueEventType, handler: QueueEventHandler): void {
    this.handlers.get(eventType)?.delete(handler);
  }

  /**
   * Handle an event by calling all registered handlers
   * 
   * @param eventType - Event type
   * @param data - Event data
   */
  private handleEvent(eventType: QueueEventType, data: any): void {
    const handlers = this.handlers.get(eventType);
    if (handlers) {
      handlers.forEach((handler) => {
        try {
          handler(eventType, data);
        } catch (error) {
          this.logger.error(`Error in event handler for ${eventType}`, error as Error);
        }
      });
    }
  }
}

/**
 * Singleton event manager instance
 */
let eventManagerInstance: QueueEventManager | null = null;

/**
 * Get the queue event manager instance
 */
export function getQueueEventManager(): QueueEventManager {
  if (!eventManagerInstance) {
    eventManagerInstance = new QueueEventManager();
  }
  return eventManagerInstance;
}
