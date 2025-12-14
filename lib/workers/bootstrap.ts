/**
 * Worker Bootstrap Module
 * 
 * Provides shared logic for starting and managing BullMQ workers.
 * Uses the unified Redis connection manager for proper connection handling.
 * 
 * @module lib/workers/bootstrap
 */

import { Worker } from 'bullmq';
import type { Processor, WorkerOptions } from 'bullmq';
import type Redis from 'ioredis';
import { createLogger } from './logger';
import { workerHealthService } from './health';
import { QUEUE_NAMES } from '../queues/types';
import { getWorkerConfig, workerConfigToOptions } from '../queues/config';
import {
  getBullMQConnectionAsync,
  isConnectionReady,
  setConnectionEventCallbacks,
  type ConnectionType,
} from '../redis/core';

const logger = createLogger('bootstrap');

/**
 * Worker definition for registration
 */
export interface WorkerDefinition {
  queueName: string;
  processor: Processor;
  options?: Partial<WorkerOptions>;
}

/**
 * Bootstrap result
 */
export interface BootstrapResult {
  workers: Worker[];
  redisConnection: Redis;
  shutdown: () => Promise<void>;
}

/**
 * Bootstrap configuration
 */
export interface BootstrapConfig {
  /** Redis URL (for validation, actual connection comes from config) */
  redisUrl: string;
  /** Process type for logging */
  processType?: 'web' | 'worker';
  /** Enable health logging interval in ms (0 to disable) */
  healthLogIntervalMs?: number;
  /** Custom worker options to merge */
  workerOptionsOverrides?: Partial<WorkerOptions>;
}

/**
 * Get BullMQ Redis connection using unified connection manager
 * 
 * @param redisUrl - Redis URL (used for validation only)
 * @returns Redis connection instance
 */
export async function createBullMQRedisConnection(redisUrl: string): Promise<Redis> {
  const { redisConfig } = await import('../redis/config');
  
  // Validate that the URL matches config (for security)
  if (redisConfig.url && redisConfig.url !== redisUrl) {
    logger.warn('Redis URL mismatch detected', {
      provided: redisUrl.replace(/:[^:@]+@/, ':****@'),
      config: redisConfig.url.replace(/:[^:@]+@/, ':****@'),
    });
    // Continue anyway - config takes precedence
  }
  
  return getBullMQConnectionAsync();
}

/**
 * Wait for Redis connection to be ready
 * Uses the unified connection manager which handles this internally
 * 
 * @param connection - Redis connection instance (unused, kept for compatibility)
 * @param timeoutMs - Timeout in milliseconds (unused, managed by unified manager)
 */
export async function waitForRedisReady(
  connection: Redis,
  timeoutMs: number = 30000
): Promise<void> {
  // The unified connection manager already waits for ready
  // This function is kept for backward compatibility
  if (connection.status === 'ready') {
    return;
  }

  // If not ready, wait using the manager
  await getBullMQConnectionAsync();
}

/**
 * Create a worker with proper configuration and event handlers
 * 
 * CONSOLIDATED: This function is the single source of truth for worker creation.
 * All worker creation should go through this function to ensure consistency.
 */
export function createWorker(
  queueName: string,
  processor: Processor,
  connection: Redis,
  optionsOverrides?: Partial<WorkerOptions>
): Worker {
  // Get config for this queue type
  const config = getWorkerConfig(queueName);
  const baseOptions = workerConfigToOptions(config);

  // Merge options: base config -> queue-specific config -> overrides
  const workerOptions: WorkerOptions = {
    ...baseOptions,
    ...optionsOverrides,
    connection,
  };

  const worker = new Worker(queueName, processor, workerOptions);

  // Set up event handlers with structured logging
  setupWorkerEventHandlers(worker, queueName);

  // Register with health service
  workerHealthService.registerWorker(queueName, worker);

  logger.info('Worker created', {
    queue: queueName,
    concurrency: workerOptions.concurrency,
  });

  return worker;
}

/**
 * Set up worker event handlers
 * 
 * SECURITY & OBSERVABILITY:
 * - Comprehensive error handling with context
 * - Metrics tracking for monitoring
 * - Error boundaries to prevent worker crashes
 */
function setupWorkerEventHandlers(worker: Worker, queueName: string): void {
  worker.on('completed', (job) => {
    try {
      const duration = job.finishedOn && job.processedOn
        ? job.finishedOn - job.processedOn
        : 0;
      logger.info('Job completed', {
        queue: queueName,
        jobId: job.id,
        durationMs: duration,
      });
      workerHealthService.trackJobDuration(duration);
    } catch (error) {
      // Error boundary: prevent event handler errors from crashing worker
      logger.error('Error in completed handler', {
        queue: queueName,
        jobId: job?.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  worker.on('failed', (job, err) => {
    try {
      logger.error('Job failed', {
        queue: queueName,
        jobId: job?.id,
        error: err.message,
        errorStack: err.stack,
        attempts: job?.attemptsMade,
        maxAttempts: job?.opts?.attempts,
      });
    } catch (error) {
      // Error boundary: prevent event handler errors from crashing worker
      logger.error('Error in failed handler', {
        queue: queueName,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  worker.on('error', (err) => {
    try {
      logger.error('Worker error', {
        queue: queueName,
        error: err.message,
        errorStack: err.stack,
        errorCode: (err as any).code,
      });
    } catch (error) {
      // Error boundary: prevent event handler errors from crashing worker
      console.error('Critical: Error in error handler', error);
    }
  });

  worker.on('stalled', (jobId) => {
    try {
      logger.warn('Job stalled', {
        queue: queueName,
        jobId,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Error in stalled handler', {
        queue: queueName,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  worker.on('active', (job) => {
    try {
      logger.debug('Job active', {
        queue: queueName,
        jobId: job.id,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      // Silent error for debug handler
    }
  });

  worker.on('closing', () => {
    try {
      logger.info('Worker closing', { queue: queueName });
    } catch (error) {
      // Silent error for closing handler
    }
  });

  worker.on('closed', () => {
    try {
      logger.info('Worker closed', { queue: queueName });
    } catch (error) {
      // Silent error for closed handler
    }
  });
}

/**
 * Load processor dynamically to avoid loading Next.js deps at startup
 */
async function loadProcessor(queueName: string): Promise<Processor> {
  switch (queueName) {
    case QUEUE_NAMES.IMAGE_GENERATION: {
      const { imageGenerationProcessor } = await import('../queues/processors/image');
      return imageGenerationProcessor;
    }
    
    case QUEUE_NAMES.STORY_GENERATION: {
      const { storyProcessor } = await import('../queues/processors/story');
      return storyProcessor;
    }
    
    case QUEUE_NAMES.WORD_TIMING: {
      const { wordTimingProcessor } = await import('../queues/processors/wordTiming');
      return wordTimingProcessor;
    }
    
    default:
      throw new Error(`Unknown queue: ${queueName}`);
  }
}

/**
 * Bootstrap all workers
 * This is the main entry point for starting workers
 */
export async function bootstrapWorkers(config: BootstrapConfig): Promise<BootstrapResult> {
  const {
    redisUrl,
    processType = 'worker',
    healthLogIntervalMs = 60000,
    workerOptionsOverrides,
  } = config;

  logger.info('Bootstrapping workers', { processType, pid: process.pid });

  // Set up connection event callbacks for monitoring
  setConnectionEventCallbacks({
    onReady: (type) => {
      logger.info('Connection ready', { type });
    },
    onError: (type, error) => {
      logger.error('Connection error', { type, error: error.message });
    },
    onReconnecting: (type, attempt) => {
      logger.warn('Connection reconnecting', { type, attempt });
    },
  });

  // Get BullMQ connection using unified manager
  logger.info('Initializing BullMQ connection...');
  const redisConnection = await createBullMQRedisConnection(redisUrl);
  logger.info('BullMQ connection ready');

  // Register with health service
  workerHealthService.setRedisConnection(redisConnection);

  // Define workers to create
  const queueNames = [
    QUEUE_NAMES.IMAGE_GENERATION,
    QUEUE_NAMES.STORY_GENERATION,
    QUEUE_NAMES.WORD_TIMING,
  ];

  const workers: Worker[] = [];

  // Create workers
  for (const queueName of queueNames) {
    try {
      const processor = await loadProcessor(queueName);
      const worker = createWorker(
        queueName,
        processor,
        redisConnection,
        workerOptionsOverrides
      );
      workers.push(worker);
    } catch (error) {
      logger.error('Failed to create worker', {
        queue: queueName,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      // Continue with other workers - one failure shouldn't stop all
    }
  }

  if (workers.length === 0) {
    throw new Error('No workers were created successfully');
  }

  // Start health logging if enabled
  if (healthLogIntervalMs > 0) {
    workerHealthService.startHealthLogging(healthLogIntervalMs);
  }

  // Create shutdown function
  const shutdown = async () => {
    logger.info('Shutting down workers...');

    // Stop health logging
    workerHealthService.stopHealthLogging();

    // Close all workers (wait for current jobs)
    const closePromises = workers.map(async (worker) => {
      const name = worker.name;
      try {
        await worker.close();
        workerHealthService.unregisterWorker(name);
        logger.info('Worker closed', { queue: name });
      } catch (error) {
        logger.error('Error closing worker', {
          queue: name,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });

    await Promise.allSettled(closePromises);

    // Note: Don't close Redis connection here - it's managed by the unified connection manager
    // The manager handles cleanup on process shutdown
    logger.info('Workers closed (Redis managed by unified manager)');
  };

  logger.info('Workers bootstrapped successfully', {
    workerCount: workers.length,
    queues: workers.map(w => w.name),
  });

  return { workers, redisConnection, shutdown };
}

/**
 * Set up graceful shutdown handlers
 */
export function setupShutdownHandlers(
  shutdown: () => Promise<void>,
  exitAfterShutdown: boolean = true
): void {
  let isShuttingDown = false;

  const handleShutdown = async (signal: string) => {
    if (isShuttingDown) {
      logger.warn('Shutdown already in progress, ignoring signal');
      return;
    }

    isShuttingDown = true;
    logger.info('Received shutdown signal', { signal });

    try {
      await shutdown();
    } catch (error) {
      logger.error('Error during shutdown', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }

    if (exitAfterShutdown) {
      process.exit(0);
    }
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));

  // Handle uncaught errors
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception', {
      error: error.message,
      stack: error.stack,
    });
    // Don't exit immediately - let graceful shutdown happen
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', {
      reason: String(reason),
    });
    // Don't exit - just log
  });

  logger.debug('Shutdown handlers registered');
}
