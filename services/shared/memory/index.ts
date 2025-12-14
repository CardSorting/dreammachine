/**
 * Memory Management Module
 * Unified exports for cache and memory management infrastructure
 * 
 * Architecture:
 * - Interfaces: Core contracts for all cache implementations
 * - Config: Centralized configuration for memory limits
 * - EvictionStrategies: Pluggable eviction algorithms (Strategy Pattern)
 * - CacheMetrics: Observability and metrics collection
 * - BaseCacheManager: Abstract base with common logic (DRY)
 * - ImageElementCache: Specialized for HTMLImageElement
 * - ResourceCache: React Suspense resource caching
 * 
 * @module services/shared/memory
 */

// ============================================
// Interfaces
// ============================================
export {
  type IDisposable,
  type ICacheEntryMeta,
  type ICacheEntry,
  type ICacheConfig,
  type IEvictionStrategy,
  type ICacheMetrics,
  type IMetricsSnapshot,
  type ICacheObserver,
  type ICacheManager,
  type IImageElementCache,
  type ICacheManagerFactory,
  type EvictionContext,
  type EvictionReason,
  DEFAULT_CACHE_CONFIG,
} from './interfaces';

// ============================================
// Configuration
// ============================================
export {
  MemoryConfig,
  BufferConfig,
  MemoryPressureConfig,
  getCacheConfig,
  calculateCleanupCount,
} from './config';

// ============================================
// Eviction Strategies
// ============================================
export {
  LRUEvictionStrategy,
  LFUEvictionStrategy,
  DistanceEvictionStrategy,
  TTLEvictionStrategy,
  CompositeEvictionStrategy,
  EvictionStrategyFactory,
} from './EvictionStrategies';

// ============================================
// Metrics and Observability
// ============================================
export {
  CacheMetricsCollector,
  AggregateMetricsCollector,
  getAggregateMetricsCollector,
} from './CacheMetrics';

// ============================================
// Base Cache Managers
// ============================================
export {
  BaseCacheManager,
  SimpleCacheManager,
  StringKeyedCacheManager,
  IndexedCacheManager,
} from './BaseCacheManager';

// ============================================
// Specialized Caches
// ============================================
export {
  ImageElementCache,
  getImageElementCache,
  resetImageElementCache,
} from './ImageElementCache';

export {
  ResourceCache,
  getResourceCache,
  resetResourceCache,
  // Backward-compatible exports
  readResource,
  writeResource,
  getCachedResource,
  clearResource,
  clearAllResources,
  clearResourcesByPrefix,
  getCacheSize,
} from './ResourceCache';
