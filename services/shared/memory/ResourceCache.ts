/**
 * Resource Cache
 * Unified resource cache for React Suspense patterns
 * Replaces utils/resourceCache.ts with proper memory management
 * 
 * @module services/shared/memory/ResourceCache
 */

import { StringKeyedCacheManager } from './BaseCacheManager';
import { MemoryConfig } from './config';
import { createLogger } from '../logging';

/**
 * Cache record for async resources
 */
type ResourceStatus = 'pending' | 'resolved' | 'rejected';

interface ResourceRecord {
  status: ResourceStatus;
  value?: unknown;
  error?: unknown;
  promise?: Promise<unknown>;
}

/**
 * Resource cache for React Suspense pattern
 * Manages async resources with proper memory management
 */
export class ResourceCache extends StringKeyedCacheManager<ResourceRecord> {
  private readonly suspenseLogger = createLogger('ResourceCache');

  constructor() {
    super({
      ...MemoryConfig.resourceCache,
      componentName: 'ResourceCache',
    });
  }

  /**
   * Read a resource (React Suspense pattern)
   * - If pending: throws promise
   * - If rejected: throws error
   * - If resolved: returns value
   */
  readResource<T>(key: string, fetcher: () => Promise<T>): T {
    const existing = this.get(key);

    if (!existing) {
      // Start fetching
      const promise = fetcher().then(
        (value) => {
          this.set(key, { status: 'resolved', value });
          return value;
        },
        (error) => {
          this.set(key, { status: 'rejected', error });
          throw error;
        }
      );

      this.set(key, { status: 'pending', promise });
      throw promise;
    }

    if (existing.status === 'pending') {
      throw existing.promise;
    }

    if (existing.status === 'rejected') {
      throw existing.error;
    }

    return existing.value as T;
  }

  /**
   * Write a resolved resource directly
   */
  writeResource(key: string, value: unknown): void {
    this.set(key, { status: 'resolved', value });
  }

  /**
   * Get a cached resource if resolved
   */
  getCachedResource<T>(key: string): T | undefined {
    const record = this.get(key);
    if (record?.status === 'resolved') {
      return record.value as T;
    }
    return undefined;
  }

  /**
   * Check if a resource is pending
   */
  isPending(key: string): boolean {
    const record = this.get(key);
    return record?.status === 'pending';
  }

  /**
   * Check if a resource has errored
   */
  hasError(key: string): boolean {
    const record = this.get(key);
    return record?.status === 'rejected';
  }

  /**
   * Clear a specific resource
   */
  clearResource(key: string): void {
    this.delete(key);
  }

  /**
   * Clear all resources
   */
  clearAllResources(): void {
    this.clear();
    this.suspenseLogger.info('All resources cleared');
  }

  /**
   * Clear resources matching a prefix
   */
  clearResourcesByPrefix(prefix: string): number {
    const cleared = this.clearByPrefix(prefix);
    if (cleared > 0) {
      this.suspenseLogger.info(`Cleared ${cleared} resources with prefix '${prefix}'`);
    }
    return cleared;
  }
}

// Singleton instance
let resourceCacheInstance: ResourceCache | null = null;

/**
 * Get the shared resource cache singleton
 */
export function getResourceCache(): ResourceCache {
  if (!resourceCacheInstance) {
    resourceCacheInstance = new ResourceCache();
  }
  return resourceCacheInstance;
}

/**
 * Reset the resource cache (for testing or navigation cleanup)
 */
export function resetResourceCache(): void {
  if (resourceCacheInstance) {
    resourceCacheInstance.dispose();
    resourceCacheInstance = null;
  }
}

// ============================================
// Backward-compatible exports
// These match the original utils/resourceCache.ts API
// ============================================

/**
 * Reads a resource from the cache (backward compatible)
 */
export function readResource<T>(key: string, fetcher: () => Promise<T>): T {
  return getResourceCache().readResource(key, fetcher);
}

/**
 * Writes a resource to the cache (backward compatible)
 */
export function writeResource(key: string, value: unknown): void {
  getResourceCache().writeResource(key, value);
}

/**
 * Gets a cached resource (backward compatible)
 */
export function getCachedResource<T>(key: string): T | undefined {
  return getResourceCache().getCachedResource<T>(key);
}

/**
 * Clears a specific resource (backward compatible)
 */
export function clearResource(key: string): void {
  getResourceCache().clearResource(key);
}

/**
 * Clears all resources (backward compatible)
 */
export function clearAllResources(): void {
  getResourceCache().clearAllResources();
}

/**
 * Clears resources by prefix (backward compatible)
 */
export function clearResourcesByPrefix(prefix: string): void {
  getResourceCache().clearResourcesByPrefix(prefix);
}

/**
 * Gets the current cache size (backward compatible)
 */
export function getCacheSize(): number {
  return getResourceCache().size();
}
