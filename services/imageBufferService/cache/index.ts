/**
 * Image Cache Module
 * Exports cache interfaces, implementations, and factories
 * 
 * @module services/imageBufferService/cache
 */

export type { IUnifiedImageCache } from './UnifiedImageCache';
export { ClientCacheFactory, getClientCache, createClientCache } from './ClientCacheFactory';

// Server cache factory exports (server-only)
export {
  ServerCacheFactory,
  getServerCache,
  createServerCache,
} from './ServerCacheFactory';
