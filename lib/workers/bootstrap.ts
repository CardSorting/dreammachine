/**
 * Worker Bootstrap Module
 * 
 * Provides shared logic for starting and managing BullMQ workers.
 * Refactored to use centralized services architecture.
 * 
 * @module lib/workers/bootstrap
 */

import type { Worker } from 'bullmq';
import type { Processor, WorkerOptions } from 'bullmq';
import type Redis from 'ioredis';
import { createLogger } from './logger';
import type {
  BootstrapResult,
  BootstrapConfig,
} from './core/types';
import {
  WorkerRegistry,
  ConnectionService,
  ObservabilityService,
  WorkerLifecycleService,
  BootstrapService,
  HealthService,
} from './services';
import { setupShutdownHandlers as setupShutdownHandlersImpl } from './shutdown';

const logger = createLogger('bootstrap');

// Singleton instances
let bootstrapService: BootstrapService | null = null;
let healthService: HealthService | null = null;
let registry: WorkerRegistry | null = null;

/**
 * Get or create service instances
 */
function getServices() {
  if (!registry) {
    registry = new WorkerRegistry();
  }
  if (!bootstrapService) {
    const connectionService = new ConnectionService();
    const observability = new ObservabilityService();
    const lifecycle = new WorkerLifecycleService(
      registry,
      observability,
      null as any // Will be set during bootstrap
    );
    bootstrapService = new BootstrapService(lifecycle, connectionService);
  }
  if (!healthService) {
    const connectionService = new ConnectionService();
    healthService = new HealthService(registry, connectionService);
  }
  return { bootstrapService, healthService, registry };
}

/**
 * Get BullMQ Redis connection using unified connection manager
 * 
 * @param redisUrl - Redis URL (used for validation only)
 * @returns Redis connection instance
 */
export async function createBullMQRedisConnection(redisUrl: string): Promise<Redis> {
  const connectionService = new ConnectionService();
  return connectionService.getConnection({
    redisUrl,
    connectionType: 'bullmq',
  });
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
  if (connection.status === 'ready') {
    return;
  }

  // If not ready, wait using the manager
  const connectionService = new ConnectionService();
  await connectionService.getConnection({
    redisUrl: process.env.REDIS_URL || '',
    connectionType: 'bullmq',
  });
}

/**
 * Create a worker with proper configuration and event handlers
 * 
 * CONSOLIDATED: This function is the single source of truth for worker creation.
 * All worker creation should go through this function to ensure consistency.
 * 
 * @deprecated Use WorkerLifecycleService.createWorker instead
 */
export function createWorker(
  queueName: string,
  processor: Processor,
  connection: Redis,
  optionsOverrides?: Partial<WorkerOptions>
): Worker {
  logger.warn('createWorker is deprecated, use WorkerLifecycleService instead');
  
  // For backward compatibility, create a temporary lifecycle service
  const tempRegistry = new WorkerRegistry();
  const tempObservability = new ObservabilityService();
  const tempLifecycle = new WorkerLifecycleService(
    tempRegistry,
    tempObservability,
    connection
  );

  // Create worker instance (synchronous for backward compatibility)
  const instance = tempLifecycle.createWorker({
    queueName,
    processor,
    options: optionsOverrides,
  }).then(inst => inst.worker);

  // This is a hack for backward compatibility - should be async
  // In practice, this should not be used in new code
  throw new Error('createWorker is deprecated and cannot be used synchronously. Use WorkerLifecycleService.createWorker instead.');
}

/**
 * Bootstrap all workers
 * This is the main entry point for starting workers
 */
export async function bootstrapWorkers(config: BootstrapConfig): Promise<BootstrapResult> {
  logger.info('Bootstrapping workers', {
    processType: config.processType ?? 'worker',
    pid: process.pid,
  });

  // Create services with proper initialization
  const connectionService = new ConnectionService();
  const redisConnection = await connectionService.getConnection({
    redisUrl: config.redisUrl,
    connectionType: 'bullmq',
  });

  const observability = new ObservabilityService();
  const workerRegistry = new WorkerRegistry();
  const lifecycle = new WorkerLifecycleService(
    workerRegistry,
    observability,
    redisConnection
  );

  const bs = new BootstrapService(lifecycle, connectionService);
  const hs = new HealthService(workerRegistry, connectionService);

  // Store for later use
  bootstrapService = bs;
  healthService = hs;
  registry = workerRegistry;

  // Bootstrap workers
  const result: BootstrapResult = await bs.bootstrap(config);

  // Start health logging if enabled
  if (config.healthLogIntervalMs && config.healthLogIntervalMs > 0) {
    hs.startHealthLogging(config.healthLogIntervalMs);
  }

  logger.info('Workers bootstrapped successfully', {
    workerCount: result.workers.length,
    queues: result.workers.map((w) => w.metadata.queueName),
  });

  return result;
}

/**
 * Set up graceful shutdown handlers
 */
export function setupShutdownHandlers(
  shutdown: () => Promise<void>,
  exitAfterShutdown: boolean = true
): void {
  setupShutdownHandlersImpl(shutdown, exitAfterShutdown);
}

/**
 * Get health service instance
 */
export function getHealthService(): HealthService {
  const { healthService } = getServices();
  return healthService;
}
