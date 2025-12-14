/**
 * Resource Cache
 * Simple implementation of a resource cache for React Suspense
 * 
 * This file re-exports from the unified memory management module
 * for backward compatibility. New code should import directly from
 * '@/services/shared/memory' for better tree-shaking.
 * 
 * @module utils/resourceCache
 * @deprecated Import from '@/services/shared/memory' instead
 */

export {
  readResource,
  writeResource,
  getCachedResource,
  clearResource,
  clearAllResources,
  clearResourcesByPrefix,
  getCacheSize,
  // Also export the class for advanced use cases
  ResourceCache,
  getResourceCache,
  resetResourceCache,
} from '@/services/shared/memory';
