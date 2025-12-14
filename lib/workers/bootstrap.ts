/**
 * Worker Bootstrap Module
 * 
 * Provides shared logic for starting and managing BullMQ workers.
 * Used by both the standalone worker process and embedded workers in Next.js.
 * 
 * @module lib/workers/bootstrap
 */

import { Worker } from 'bullmq';
import type { Processor, WorkerOptions } from 'bullmq';
import Redis from 'ioredis';
import type { RedisOptions } from 'ioredis';
import { createLogger } from './logger';
import { workerHealthService } from './health';
import { QUEUE_NAMES } from '../queues/types';
import { getWorkerConfig, workerConfigToOptions } from '../queues/config';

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
  /** Redis URL (required) */
  redisUrl: string;
  /** Process type for logging */
  processType?: 'web' | 'worker';
  /** Enable health logging interval in ms (0 to disable) */
  healthLogIntervalMs?: number;
  /** Custom worker options to merge */
  workerOptionsOverrides?: Partial<WorkerOptions>;
}

/**
 * Create a Redis connection for BullMQ
 * BullMQ requires maxRetriesPerRequest to be null
 */
export function createBullMQRedisConnection(redisUrl: string): Redis {
  const usesTls = redisUrl.startsWith('rediss://');
  const urlForLogging = redisUrl.replace(/:[^:@]+@/, ':****@');
  
  logger.info('Connecting to Redis', {
    url: urlForLogging.split('@')[1] || urlForLogging,
    tls: usesTls,
  });

  const options: RedisOptions = {
    // BullMQ requirement
    maxRetriesPerRequest: null,
    enableOfflineQueue: true,
    // Timeouts
    connectTimeout: 30000,
    commandTimeout: 15000,
    // Retry strategy
    retryStrategy: (times: number) => {
      const delay = Math.min(times * 100, 5000);
      logger.debug('Redis retry', { attempt: times, delayMs: delay });
      return delay;
    },
  };

  if (usesTls) {
    options.tls = { rejectUnauthorized: false };
  }

  const connection = new Redis(redisUrl, options);

  // Set up connection event handlers
  connection.on('connect', () => {
    logger.debug('Redis connecting');
  });

  connection.on('ready', () => {
    logger.info('Redis ready');
  });

  connection.on('error', (err) => {
    logger.error('Redis error', { error: err.message });
  });

  connection.on('close', () => {
    logger.warn('Redis connection closed');
  });

  connection.on('reconnecting', (delay: number) => {
    logger.info('Redis reconnecting', { delayMs: delay });
  });

  return connection;
}

/**
 * Wait for Redis connection to be ready
 */
export async function waitForRedisReady(
  connection: Redis,
  timeoutMs: number = 30000
): Promise<void> {
  if (connection.status === 'ready') {
    return;
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error(`Redis connection timeout after ${timeoutMs}ms`));
    }, timeoutMs);

    const onReady = () => {
      cleanup();
      resolve();
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    const cleanup = () => {
      clearTimeout(timeout);
      connection.removeListener('ready', onReady);
      connection.removeListener('error', onError);
    };

    connection.once('ready', onReady);
    connection.once('error', onError);
  });
}

/**
 * Create a worker with proper configuration and event handlers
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
  worker.on('completed', (job) => {
    const duration = job.finishedOn && job.processedOn
      ? job.finishedOn - job.processedOn
      : 0;
    logger.info('Job completed', {
      queue: queueName,
      jobId: job.id,
      durationMs: duration,
    });
    workerHealthService.trackJobDuration(duration);
  });

  worker.on('failed', (job, err) => {
    logger.error('Job failed', {
      queue: queueName,
      jobId: job?.id,
      error: err.message,
      attempts: job?.attemptsMade,
    });
  });

  worker.on('error', (err) => {
    logger.error('Worker error', { queue: queueName, error: err.message });
  });

  worker.on('stalled', (jobId) => {
    logger.warn('Job stalled', { queue: queueName, jobId });
  });

  worker.on('active', (job) => {
    logger.debug('Job active', { queue: queueName, jobId: job.id });
  });

  // Register with health service
  workerHealthService.registerWorker(queueName, worker);

  logger.info('Worker created', {
    queue: queueName,
    concurrency: workerOptions.concurrency,
  });

  return worker;
}

/**
 * Load processor dynamically to avoid loading Next.js deps at startup
 */
async function loadProcessor(queueName: string): Promise<Processor> {
  switch (queueName) {
    case QUEUE_NAMES.IMAGE_GENERATION:
      const { imageGenerationProcessor } = await import('../queues/processors/image');
      return imageGenerationProcessor;
    
    case QUEUE_NAMES.STORY_GENERATION:
      const { storyProcessor } = await import('../queues/processors/story');
      return storyProcessor;
    
    case QUEUE_NAMES.WORD_TIMING:
      const { wordTimingProcessor } = await import('../queues/processors/wordTiming');
      return wordTimingProcessor;
    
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

  // Create Redis connection
  const redisConnection = createBullMQRedisConnection(redisUrl);
  
  // Wait for connection to be ready
  await waitForRedisReady(redisConnection);
  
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
    logger.info('Shutting down workers');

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

    // Close Redis connection
    try {
      await redisConnection.quit();
      logger.info('Redis connection closed');
    } catch (error) {
      logger.error('Error closing Redis', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      redisConnection.disconnect();
    }

    logger.info('Shutdown complete');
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
      logger.warn('Shutdown already in progress');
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

