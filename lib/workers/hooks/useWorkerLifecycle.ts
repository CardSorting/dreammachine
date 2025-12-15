/**
 * Worker Lifecycle Hook
 * 
 * Composable hook for managing worker lifecycle
 * 
 * @module lib/workers/hooks/useWorkerLifecycle
 */

import { useMemo } from 'react';
import type { IWorkerLifecycleManager, IWorkerRegistry } from '../core/interfaces';
import type { WorkerConfig, WorkerInstance, ShutdownOptions } from '../core/types';
import { WorkerLifecycleService } from '../services/WorkerLifecycleService';
import { WorkerRegistry } from '../services/WorkerRegistry';
import { ConnectionService } from '../services/ConnectionService';
import { ObservabilityService } from '../services/ObservabilityService';
import { getConnectionAsync } from '../../redis/core/UnifiedConnectionManager';

/**
 * Worker lifecycle hook
 * 
 * Provides lifecycle management for workers
 */
export function useWorkerLifecycle(redisConnection: any) {
  const services = useMemo(() => {
    const registry = new WorkerRegistry();
    const observability = new ObservabilityService();
    const lifecycle = new WorkerLifecycleService(registry, observability, redisConnection);

    return {
      registry,
      observability,
      lifecycle,
    };
  }, [redisConnection]);

  return {
    /**
     * Create a worker
     */
    createWorker: async (config: WorkerConfig): Promise<WorkerInstance> => {
      return services.lifecycle.createWorker(config);
    },

    /**
     * Start a worker
     */
    startWorker: async (instance: WorkerInstance): Promise<void> => {
      return services.lifecycle.startWorker(instance);
    },

    /**
     * Stop a worker
     */
    stopWorker: async (instance: WorkerInstance, options?: ShutdownOptions): Promise<void> => {
      return services.lifecycle.stopWorker(instance, options);
    },

    /**
     * Pause a worker
     */
    pauseWorker: async (instance: WorkerInstance): Promise<void> => {
      return services.lifecycle.pauseWorker(instance);
    },

    /**
     * Resume a worker
     */
    resumeWorker: async (instance: WorkerInstance): Promise<void> => {
      return services.lifecycle.resumeWorker(instance);
    },

    /**
     * Get all workers
     */
    getWorkers: (): WorkerInstance[] => {
      return services.registry.getAll();
    },

    /**
     * Get worker by queue name
     */
    getWorker: (queueName: string): WorkerInstance | undefined => {
      return services.registry.get(queueName);
    },
  };
}

/**
 * Bootstrap hook
 * 
 * Provides bootstrap functionality for workers
 */
export async function useBootstrap(config: any) {
  const registry = new WorkerRegistry();
  const observability = new ObservabilityService();
  const connectionService = new ConnectionService();
  const redisConnection = await connectionService.getConnection({
    redisUrl: config.redisUrl,
    connectionType: 'bullmq',
  });
  const lifecycle = new WorkerLifecycleService(registry, observability, redisConnection);
  const { BootstrapService } = await import('../services/BootstrapService');
  const bootstrap = new BootstrapService(lifecycle, connectionService);

  return bootstrap.bootstrap(config);
}
