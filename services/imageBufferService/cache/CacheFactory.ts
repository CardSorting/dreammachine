/**
 * Cache Factory
 * Unified factory that delegates to client or server factories
 * For client-side code, use ClientCacheFactory directly
 * For server-side code, use ServerCacheFactory directly
 * 
 * @module services/imageBufferService/cache/CacheFactory
 * @deprecated Use ClientCacheFactory or ServerCacheFactory directly
 */

import { getClientCache as getClient } from './ClientCacheFactory';

/**
 * Get client-side cache service
 * Delegates to ClientCacheFactory
 * 
 * @returns Client-side cache service instance
 */
export function getClientCache() {
  return getClient();
}

// Re-export client factory for convenience
export * from './ClientCacheFactory';
