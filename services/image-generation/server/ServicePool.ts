/**
 * Server Image Service Pool
 * Maintains a pool of reusable ServerImageService instances
 * Improves performance by avoiding service recreation for each job
 * 
 * @module services/image-generation/server/ServicePool
 */

import { ServerImageService, createServerImageService } from './ServerImageService';

/**
 * Service pool configuration
 */
interface ServicePoolConfig {
  /** Maximum number of service instances to maintain */
  maxPoolSize: number;
  /** Time in ms before recycling a service instance */
  recycleAfterMs: number;
}

/**
 * Default pool configuration
 * Optimized for typical worker concurrency settings
 */
const DEFAULT_CONFIG: ServicePoolConfig = {
  maxPoolSize: 10,
  recycleAfterMs: 5 * 60 * 1000, // 5 minutes
};

/**
 * Pooled service entry
 */
interface PooledService {
  service: ServerImageService;
  createdAt: number;
  lastUsedAt: number;
  useCount: number;
}

/**
 * Server Image Service Pool
 * Maintains reusable service instances for performance
 */
class ServerImageServicePool {
  private pool: PooledService[] = [];
  private config: ServicePoolConfig;

  constructor(config: Partial<ServicePoolConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Acquire a service instance from the pool
   * Creates new instance if pool is empty
   */
  acquire(): ServerImageService {
    const now = Date.now();
    
    // Clean up expired services
    this.pool = this.pool.filter(entry => {
      const age = now - entry.createdAt;
      return age < this.config.recycleAfterMs;
    });

    // Try to get an existing service
    if (this.pool.length > 0) {
      const entry = this.pool.pop()!;
      entry.lastUsedAt = now;
      entry.useCount++;
      
      // Return service to pool after use is complete
      // (caller doesn't need to explicitly release - service is stateless)
      this.scheduleReturn(entry);
      
      return entry.service;
    }

    // Create new service
    const newEntry: PooledService = {
      service: createServerImageService(),
      createdAt: now,
      lastUsedAt: now,
      useCount: 1,
    };

    // Schedule return to pool
    this.scheduleReturn(newEntry);

    return newEntry.service;
  }

  /**
   * Schedule returning a service to the pool
   */
  private scheduleReturn(entry: PooledService): void {
    // Use setImmediate to return to pool after current event loop
    setImmediate(() => {
      // Only return if pool has room and service isn't too old
      const now = Date.now();
      const age = now - entry.createdAt;
      
      if (this.pool.length < this.config.maxPoolSize && age < this.config.recycleAfterMs) {
        this.pool.push(entry);
      }
    });
  }

  /**
   * Get pool statistics
   */
  getStats(): {
    poolSize: number;
    maxPoolSize: number;
  } {
    return {
      poolSize: this.pool.length,
      maxPoolSize: this.config.maxPoolSize,
    };
  }

  /**
   * Clear the pool
   */
  clear(): void {
    this.pool = [];
  }
}

// Singleton pool instance
let poolInstance: ServerImageServicePool | null = null;

/**
 * Get the shared service pool instance
 */
export function getServerImageServicePool(): ServerImageServicePool {
  if (!poolInstance) {
    poolInstance = new ServerImageServicePool();
  }
  return poolInstance;
}

/**
 * Get a server image service from the pool
 * This is the recommended way to get a service instance in job processors
 */
export function getPooledServerImageService(): ServerImageService {
  return getServerImageServicePool().acquire();
}
