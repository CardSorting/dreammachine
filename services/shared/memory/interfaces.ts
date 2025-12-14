/**
 * Memory Management Interfaces
 * Core interfaces following SOLID principles for cache and memory management
 * 
 * @module services/shared/memory/interfaces
 */

/**
 * Interface for resources that can be disposed to free memory
 * Follows the Disposable pattern for deterministic resource cleanup
 */
export interface IDisposable {
  /**
   * Dispose of resources to free memory
   * Must be idempotent (safe to call multiple times)
   */
  dispose(): void;

  /**
   * Check if the resource has been disposed
   */
  isDisposed(): boolean;
}

/**
 * Cache entry metadata for tracking and eviction
 */
export interface ICacheEntryMeta {
  /** When the entry was created */
  readonly createdAt: number;
  /** When the entry was last accessed */
  lastAccessedAt: number;
  /** Access count for LFU eviction */
  accessCount: number;
  /** Optional size in bytes for memory tracking */
  sizeBytes?: number;
}

/**
 * Cache entry wrapper that includes metadata
 */
export interface ICacheEntry<T> extends ICacheEntryMeta {
  /** The cached value */
  value: T;
  /** Optional key for logging/debugging */
  key?: string;
}

/**
 * Cache configuration options
 */
export interface ICacheConfig {
  /** Maximum number of entries in cache */
  readonly maxSize: number;
  /** Threshold to trigger cleanup (percentage of maxSize) */
  readonly cleanupThreshold: number;
  /** TTL in milliseconds (0 = no expiry) */
  readonly ttlMs: number;
  /** Enable metrics collection */
  readonly enableMetrics: boolean;
  /** Component name for logging */
  readonly componentName: string;
}

/**
 * Default cache configuration
 */
export const DEFAULT_CACHE_CONFIG: ICacheConfig = {
  maxSize: 50,
  cleanupThreshold: 0.8, // Cleanup at 80% capacity
  ttlMs: 0, // No expiry by default
  enableMetrics: true,
  componentName: 'Cache',
};

/**
 * Eviction strategy interface (Strategy Pattern)
 * Allows different eviction algorithms to be plugged in
 */
export interface IEvictionStrategy<K, V> {
  /** Strategy name for logging */
  readonly name: string;

  /**
   * Select entries to evict
   * @param entries - Current cache entries
   * @param countToEvict - Number of entries to evict
   * @param context - Optional context (e.g., current index for distance-based)
   * @returns Keys to evict
   */
  selectForEviction(
    entries: Map<K, ICacheEntry<V>>,
    countToEvict: number,
    context?: EvictionContext
  ): K[];
}

/**
 * Context for eviction decisions
 */
export interface EvictionContext {
  /** Current position/index (for distance-based eviction) */
  currentPosition?: number;
  /** Priority items that should not be evicted */
  protectedKeys?: Set<unknown>;
}

/**
 * Cache metrics for observability
 */
export interface ICacheMetrics {
  /** Total number of get operations */
  hits: number;
  /** Total number of cache misses */
  misses: number;
  /** Total number of evictions */
  evictions: number;
  /** Current cache size */
  currentSize: number;
  /** Peak cache size */
  peakSize: number;
  /** Total bytes (if tracked) */
  totalBytes: number;
  /** Last cleanup timestamp */
  lastCleanupAt: number | null;
}

/**
 * Metrics snapshot for reporting
 */
export interface IMetricsSnapshot extends ICacheMetrics {
  /** Hit rate percentage */
  hitRate: number;
  /** Cache utilization percentage */
  utilization: number;
  /** Snapshot timestamp */
  timestamp: number;
}

/**
 * Observer interface for cache events (Observer Pattern)
 */
export interface ICacheObserver<K, V> {
  onHit?(key: K, entry: ICacheEntry<V>): void;
  onMiss?(key: K): void;
  onEviction?(key: K, entry: ICacheEntry<V>, reason: EvictionReason): void;
  onSet?(key: K, entry: ICacheEntry<V>): void;
  onClear?(): void;
}

/**
 * Reason for eviction
 */
export type EvictionReason = 'capacity' | 'ttl' | 'manual' | 'memory-pressure';

/**
 * Generic cache manager interface
 * Core interface for all cache implementations
 */
export interface ICacheManager<K, V> extends IDisposable {
  /** Get a cached value */
  get(key: K): V | undefined;

  /** Set a cached value */
  set(key: K, value: V, sizeBytes?: number): void;

  /** Check if key exists in cache */
  has(key: K): boolean;

  /** Delete a specific entry */
  delete(key: K): boolean;

  /** Clear all entries */
  clear(): void;

  /** Current number of entries */
  size(): number;

  /** Get all keys */
  keys(): K[];

  /** Get metrics snapshot */
  getMetrics(): IMetricsSnapshot;

  /** Trigger manual cleanup */
  cleanup(context?: EvictionContext): number;

  /** Register an observer */
  addObserver(observer: ICacheObserver<K, V>): void;

  /** Remove an observer */
  removeObserver(observer: ICacheObserver<K, V>): void;
}

/**
 * Specialized interface for image element caching
 */
export interface IImageElementCache extends ICacheManager<number, HTMLImageElement> {
  /** Properly dispose an image element */
  disposeImage(index: number): void;

  /** Cleanup based on current position */
  cleanupAroundPosition(currentIndex: number, buffer: number): number;
}

/**
 * Factory interface for creating cache managers
 */
export interface ICacheManagerFactory<K, V> {
  create(config?: Partial<ICacheConfig>): ICacheManager<K, V>;
}
