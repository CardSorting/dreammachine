/**
 * Image Cache Module
 * Exports cache interfaces, implementations, and factories
 * 
 * @module services/imageBufferService/cache
 */

export type { IUnifiedImageCache } from './UnifiedImageCache';
export { ClientCacheFactory, getClientCache, createClientCache } from './ClientCacheFactory';
export { getClientCache as getCache } from './CacheFactory';
