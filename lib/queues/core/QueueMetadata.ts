/**
 * Queue metadata types
 * Defines metadata structure for queue registry
 * 
 * @module lib/queues/core/QueueMetadata
 */

import type { QueueConfig } from '../config';

/**
 * Queue metadata
 */
export interface QueueMetadata {
  /**
   * Queue name
   */
  name: string;

  /**
   * Queue configuration
   */
  config: QueueConfig;

  /**
   * Queue type (for categorization)
   */
  type?: string;

  /**
   * Description of the queue
   */
  description?: string;

  /**
   * Whether the queue is active
   */
  active: boolean;

  /**
   * Registration timestamp
   */
  registeredAt: number;
}

/**
 * Queue health status
 */
export interface QueueHealthStatus {
  /**
   * Queue name
   */
  name: string;

  /**
   * Whether the queue is healthy
   */
  healthy: boolean;

  /**
   * Error message if unhealthy
   */
  error?: string;

  /**
   * Queue statistics
   */
  stats?: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    paused: number;
  };

  /**
   * Health check timestamp
   */
  timestamp: number;
}
