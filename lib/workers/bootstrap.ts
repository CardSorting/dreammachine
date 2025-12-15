/**
 * Worker Bootstrap
 * 
 * Main entry point for bootstrapping workers using the services architecture.
 * 
 * @module lib/workers/bootstrap
 */

import type { BootstrapResult, BootstrapConfig } from './core/types';
import {
  WorkerRegistry,
  ConnectionService,
  ObservabilityService,
  WorkerLifecycleService,
  BootstrapService,
  HealthService,
} from './services';
import { setupShutdownHandlers } from './shutdown';
import { setHealthService } from './http-health';
import { createLogger } from './logger';

const logger = createLogger('bootstrap');

// Global service instances
let globalBootstrapService: BootstrapService | null = null;
let globalHealthService: HealthService | null = null;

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
    ...config.connectionConfig,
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
  globalBootstrapService = bs;
  globalHealthService = hs;
  
  // Set health service for HTTP health server
  setHealthService(hs);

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
 * Get health service instance
 */
export function getHealthService(): HealthService {
  if (!globalHealthService) {
    throw new Error('Health service not initialized. Call bootstrapWorkers first.');
  }
  return globalHealthService;
}

// Re-export shutdown handlers
export { setupShutdownHandlers };
