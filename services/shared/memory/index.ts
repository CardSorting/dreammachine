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
 * - MemoryPressureMonitor: Real-time memory pressure detection
 * - BackpressureController: Adaptive throttling and concurrency control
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
  ConcurrencyConfig,
  getCacheConfig,
  calculateCleanupCount,
} from './config';

// ============================================
// Memory Pressure Monitoring
// ============================================
export {
  MemoryPressureMonitor,
  getMemoryPressureMonitor,
  resetMemoryPressureMonitor,
  type MemoryPressureLevel,
  type MemoryUsageSnapshot,
  type MemoryPressureListener,
} from './MemoryPressureMonitor';

// ============================================
// Backpressure Control
// ============================================
export {
  BackpressureController,
  createImageLoadingBackpressure,
  createVideoRenderingBackpressure,
  createImageGenerationBackpressure,
  getImageLoadingBackpressure,
  getVideoRenderingBackpressure,
  resetBackpressureControllers,
  type BackpressureConfig,
  type BackpressureStats,
} from './BackpressureController';

// ============================================
// Throttle Utilities
// ============================================
export {
  // Core utilities
  yieldToMain,
  sleep,
  yieldEvery,
  yieldUnderPressure,
  hintGC,
  // Adaptive delays
  getAdaptiveDelay,
  adaptiveDelay,
  // Rate limiting
  RateLimiter,
  AdaptiveRateLimiter,
  // Batch processing
  processBatchWithThrottle,
  // Function wrappers
  createThrottledFunction,
  createDebouncedFunction,
  // Frame pacing
  FramePacer,
} from './ThrottleUtils';

// ============================================
// Frame Budget Management
// ============================================
export {
  FrameBudgetManager,
  createVideoFrameBudget,
  getFrameBudgetManager,
  resetFrameBudgetManager,
  type FrameBudgetConfig,
  type FrameBudgetStats,
  type FrameDecision,
} from './FrameBudgetManager';

// ============================================
// Emergency Cleanup
// ============================================
export {
  getEmergencyCleanupManager,
  resetEmergencyCleanupManager,
  registerCleanupHandler,
  triggerEmergencyCleanup,
  type CleanupHandler,
  type EmergencyCleanupConfig,
} from './EmergencyCleanup';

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
