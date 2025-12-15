/**
 * Base Cache Manager
 * Abstract base class with common cache logic following DRY principles
 * Provides core functionality that specialized caches can extend
 * 
 * @module services/shared/memory/BaseCacheManager
 */

import {
  ICacheManager,
  ICacheConfig,
  ICacheEntry,
  ICacheObserver,
  IEvictionStrategy,
  IMetricsSnapshot,
  EvictionContext,
  EvictionReason,
  DEFAULT_CACHE_CONFIG,
} from './interfaces';
import { LRUEvictionStrategy } from './EvictionStrategies';
import { CacheMetricsCollector } from './CacheMetrics';
import { createLogger, type IImageGenerationLogger } from '../logging/ImageGenerationLogger';

/**
 * Abstract base cache manager
 * Implements common caching logic with configurable eviction strategy
 */
export abstract class BaseCacheManager<K, V> implements ICacheManager<K, V> {
  protected readonly cache: Map<K, ICacheEntry<V>>;
  protected readonly config: ICacheConfig;
  protected readonly evictionStrategy: IEvictionStrategy<K, V>;
  protected readonly metricsCollector: CacheMetricsCollector<K, V>;
  protected readonly logger: IImageGenerationLogger;
  protected readonly observers: Set<ICacheObserver<K, V>>;
  protected disposed: boolean = false;

  constructor(
    config?: Partial<ICacheConfig>,
    evictionStrategy?: IEvictionStrategy<K, V>
  ) {
    this.config = { ...DEFAULT_CACHE_CONFIG, ...config };
    this.cache = new Map();
    this.evictionStrategy = evictionStrategy ?? new LRUEvictionStrategy<K, V>();
    this.metricsCollector = new CacheMetricsCollector(
      this.config.componentName,
      this.config.enableMetrics
    );
    this.logger = createLogger(this.config.componentName);
    this.observers = new Set();

    // Register metrics collector as observer
    this.addObserver(this.metricsCollector);
  }

  /**
   * Get a value from cache
   */
  get(key: K): V | undefined {
    this.ensureNotDisposed();

    const entry = this.cache.get(key);
    
    if (!entry) {
      this.notifyMiss(key);
      return undefined;
    }

    // Check TTL if configured
    if (this.config.ttlMs > 0) {
      const age = Date.now() - entry.createdAt;
      if (age > this.config.ttlMs) {
        this.evictEntry(key, entry, 'ttl');
        this.notifyMiss(key);
        return undefined;
      }
    }

    // Update access metadata
    entry.lastAccessedAt = Date.now();
    entry.accessCount++;

    this.notifyHit(key, entry);
    return entry.value;
  }

  /**
   * Set a value in cache
   */
  set(key: K, value: V, sizeBytes?: number): void {
    this.ensureNotDisposed();

    // Check if we need to evict before adding
    if (!this.cache.has(key) && this.cache.size >= this.config.maxSize) {
      this.evictToMakeRoom(1);
    }

    const now = Date.now();
    const existingEntry = this.cache.get(key);

    const entry: ICacheEntry<V> = {
      value,
      createdAt: existingEntry?.createdAt ?? now,
      lastAccessedAt: now,
      accessCount: existingEntry ? existingEntry.accessCount + 1 : 1,
      sizeBytes,
      key: String(key),
    };

    this.cache.set(key, entry);
    this.notifySet(key, entry);
    this.metricsCollector.updateSize(this.cache.size);
  }

  /**
   * Check if key exists
   */
  has(key: K): boolean {
    this.ensureNotDisposed();
    
    const entry = this.cache.get(key);
    if (!entry) return false;

    // Check TTL
    if (this.config.ttlMs > 0) {
      const age = Date.now() - entry.createdAt;
      if (age > this.config.ttlMs) {
        this.evictEntry(key, entry, 'ttl');
        return false;
      }
    }

    return true;
  }

  /**
   * Delete a specific entry
   */
  delete(key: K): boolean {
    this.ensureNotDisposed();

    const entry = this.cache.get(key);
    if (!entry) return false;

    this.evictEntry(key, entry, 'manual');
    return true;
  }

  /**
   * Clear all entries
   */
  clear(): void {
    this.ensureNotDisposed();

    // Dispose all entries
    for (const [key, entry] of this.cache) {
      this.disposeEntry(key, entry);
    }

    this.cache.clear();
    this.notifyClear();
    this.metricsCollector.updateSize(0);
  }

  /**
   * Get current size
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Get all keys
   */
  keys(): K[] {
    return Array.from(this.cache.keys());
  }

  /**
   * Get metrics snapshot
   */
  getMetrics(): IMetricsSnapshot {
    return this.metricsCollector.getSnapshot(this.config.maxSize);
  }

  /**
   * Trigger cleanup based on eviction strategy
   */
  cleanup(context?: EvictionContext): number {
    this.ensureNotDisposed();

    const thresholdSize = Math.floor(
      this.config.maxSize * this.config.cleanupThreshold
    );

    if (this.cache.size <= thresholdSize) {
      return 0;
    }

    const countToEvict = this.cache.size - thresholdSize;
    return this.evictToMakeRoom(countToEvict, context);
  }

  /**
   * Add an observer
   */
  addObserver(observer: ICacheObserver<K, V>): void {
    this.observers.add(observer);
  }

  /**
   * Remove an observer
   */
  removeObserver(observer: ICacheObserver<K, V>): void {
    this.observers.delete(observer);
  }

  /**
   * Dispose the cache manager
   */
  dispose(): void {
    if (this.disposed) return;

    this.clear();
    this.observers.clear();
    this.disposed = true;
    
    this.logger.info('Cache manager disposed');
  }

  /**
   * Check if disposed
   */
  isDisposed(): boolean {
    return this.disposed;
  }

  /**
   * Template method for disposing individual entries
   * Subclasses can override to add custom cleanup logic
   */
  protected disposeEntry(key: K, entry: ICacheEntry<V>): void {
    // Base implementation does nothing
    // Subclasses override for specific resource cleanup
  }

  /**
   * Evict entries to make room
   */
  protected evictToMakeRoom(count: number, context?: EvictionContext): number {
    const keysToEvict = this.evictionStrategy.selectForEviction(
      this.cache,
      count,
      context
    );

    for (const key of keysToEvict) {
      const entry = this.cache.get(key);
      if (entry) {
        this.evictEntry(key, entry, 'capacity');
      }
    }

    this.metricsCollector.recordCleanup(keysToEvict.length);
    this.metricsCollector.updateSize(this.cache.size);

    return keysToEvict.length;
  }

  /**
   * Evict a single entry
   */
  protected evictEntry(key: K, entry: ICacheEntry<V>, reason: EvictionReason): void {
    this.disposeEntry(key, entry);
    this.cache.delete(key);
    this.notifyEviction(key, entry, reason);
  }

  /**
   * Ensure cache is not disposed
   */
  protected ensureNotDisposed(): void {
    if (this.disposed) {
      throw new Error(`${this.config.componentName} has been disposed`);
    }
  }

  // Observer notification methods
  protected notifyHit(key: K, entry: ICacheEntry<V>): void {
    for (const observer of this.observers) {
      observer.onHit?.(key, entry);
    }
  }

  protected notifyMiss(key: K): void {
    for (const observer of this.observers) {
      observer.onMiss?.(key);
    }
  }

  protected notifyEviction(key: K, entry: ICacheEntry<V>, reason: EvictionReason): void {
    for (const observer of this.observers) {
      observer.onEviction?.(key, entry, reason);
    }
  }

  protected notifySet(key: K, entry: ICacheEntry<V>): void {
    for (const observer of this.observers) {
      observer.onSet?.(key, entry);
    }
  }

  protected notifyClear(): void {
    for (const observer of this.observers) {
      observer.onClear?.();
    }
  }
}

/**
 * Simple cache manager for general-purpose caching
 * Ready to use without customization
 */
export class SimpleCacheManager<K, V> extends BaseCacheManager<K, V> {
  constructor(config?: Partial<ICacheConfig>) {
    super(config);
  }
}

/**
 * String-keyed cache manager (common use case)
 */
export class StringKeyedCacheManager<V> extends BaseCacheManager<string, V> {
  constructor(config?: Partial<ICacheConfig>) {
    super({
      componentName: 'StringCache',
      ...config,
    });
  }

  /**
   * Get or compute a value
   */
  async getOrCompute(
    key: string,
    compute: () => Promise<V>
  ): Promise<V> {
    const existing = this.get(key);
    if (existing !== undefined) {
      return existing;
    }

    const value = await compute();
    this.set(key, value);
    return value;
  }

  /**
   * Clear entries matching a prefix
   */
  clearByPrefix(prefix: string): number {
    const keysToRemove: string[] = [];
    
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }

    for (const key of keysToRemove) {
      this.delete(key);
    }

    return keysToRemove.length;
  }
}

/**
 * Number-keyed cache manager (for index-based access like video frames)
 */
export class IndexedCacheManager<V> extends BaseCacheManager<number, V> {
  constructor(
    config?: Partial<ICacheConfig>,
    evictionStrategy?: IEvictionStrategy<number, V>
  ) {
    super(
      {
        componentName: 'IndexedCache',
        ...config,
      },
      evictionStrategy
    );
  }

  /**
   * Cleanup entries outside a range around current position
   */
  cleanupAroundPosition(currentIndex: number, buffer: number): number {
    const minIndex = currentIndex - buffer;
    const maxIndex = currentIndex + buffer;

    const keysToRemove: number[] = [];
    
    for (const key of this.cache.keys()) {
      if (key < minIndex || key > maxIndex) {
        keysToRemove.push(key);
      }
    }

    for (const key of keysToRemove) {
      this.delete(key);
    }

    return keysToRemove.length;
  }

  /**
   * Prefetch entries around current position
   */
  async prefetchAround(
    currentIndex: number,
    lookahead: number,
    loader: (index: number) => Promise<V | null>
  ): Promise<void> {
    const promises: Promise<void>[] = [];

    for (let offset = 1; offset <= lookahead; offset++) {
      const nextIndex = currentIndex + offset;
      
      if (!this.has(nextIndex)) {
        promises.push(
          loader(nextIndex)
            .then(value => {
              if (value !== null) {
                this.set(nextIndex, value);
              }
            })
            .catch(() => {
              // Silently fail prefetch
            })
        );
      }
    }

    await Promise.allSettled(promises);
  }
}
