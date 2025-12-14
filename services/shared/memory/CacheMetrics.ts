/**
 * Cache Metrics and Observability
 * Provides metrics collection and reporting for cache operations
 * 
 * @module services/shared/memory/CacheMetrics
 */

import { ICacheMetrics, IMetricsSnapshot, EvictionReason, ICacheObserver, ICacheEntry } from './interfaces';
import { createLogger, type IImageGenerationLogger } from '../logging';

/**
 * Metrics collector for cache operations
 * Implements Observer pattern for cache events
 */
export class CacheMetricsCollector<K, V> implements ICacheObserver<K, V> {
  private readonly logger: IImageGenerationLogger;
  private readonly metrics: ICacheMetrics;
  private readonly componentName: string;
  private readonly enabled: boolean;

  constructor(componentName: string, enabled: boolean = true) {
    this.componentName = componentName;
    this.logger = createLogger(`${componentName}Metrics`);
    this.enabled = enabled;
    this.metrics = this.createInitialMetrics();
  }

  private createInitialMetrics(): ICacheMetrics {
    return {
      hits: 0,
      misses: 0,
      evictions: 0,
      currentSize: 0,
      peakSize: 0,
      totalBytes: 0,
      lastCleanupAt: null,
    };
  }

  /**
   * Record a cache hit
   */
  onHit(key: K, entry: ICacheEntry<V>): void {
    if (!this.enabled) return;
    
    this.metrics.hits++;
    this.logger.debug('Cache hit', {
      key: String(key),
      accessCount: entry.accessCount,
    });
  }

  /**
   * Record a cache miss
   */
  onMiss(key: K): void {
    if (!this.enabled) return;
    
    this.metrics.misses++;
    this.logger.debug('Cache miss', { key: String(key) });
  }

  /**
   * Record an eviction
   */
  onEviction(key: K, entry: ICacheEntry<V>, reason: EvictionReason): void {
    if (!this.enabled) return;
    
    this.metrics.evictions++;
    if (entry.sizeBytes) {
      this.metrics.totalBytes -= entry.sizeBytes;
    }
    
    this.logger.debug('Cache eviction', {
      key: String(key),
      reason,
      age: Date.now() - entry.createdAt,
    });
  }

  /**
   * Record a set operation
   */
  onSet(key: K, entry: ICacheEntry<V>): void {
    if (!this.enabled) return;
    
    this.metrics.currentSize++;
    if (this.metrics.currentSize > this.metrics.peakSize) {
      this.metrics.peakSize = this.metrics.currentSize;
    }
    
    if (entry.sizeBytes) {
      this.metrics.totalBytes += entry.sizeBytes;
    }
  }

  /**
   * Record cache clear
   */
  onClear(): void {
    if (!this.enabled) return;
    
    this.logger.info('Cache cleared', {
      previousSize: this.metrics.currentSize,
    });
    
    this.metrics.currentSize = 0;
    this.metrics.totalBytes = 0;
    this.metrics.lastCleanupAt = Date.now();
  }

  /**
   * Update current size (for sync with actual cache)
   */
  updateSize(size: number): void {
    this.metrics.currentSize = size;
    if (size > this.metrics.peakSize) {
      this.metrics.peakSize = size;
    }
  }

  /**
   * Record cleanup operation
   */
  recordCleanup(evictedCount: number): void {
    if (!this.enabled) return;
    
    this.metrics.lastCleanupAt = Date.now();
    this.logger.info('Cache cleanup', {
      evictedCount,
      currentSize: this.metrics.currentSize,
    });
  }

  /**
   * Get metrics snapshot
   */
  getSnapshot(maxSize: number): IMetricsSnapshot {
    const total = this.metrics.hits + this.metrics.misses;
    const hitRate = total > 0 ? (this.metrics.hits / total) * 100 : 0;
    const utilization = maxSize > 0 
      ? (this.metrics.currentSize / maxSize) * 100 
      : 0;

    return {
      ...this.metrics,
      hitRate: Math.round(hitRate * 100) / 100,
      utilization: Math.round(utilization * 100) / 100,
      timestamp: Date.now(),
    };
  }

  /**
   * Reset metrics
   */
  reset(): void {
    Object.assign(this.metrics, this.createInitialMetrics());
  }

  /**
   * Log summary report
   */
  logSummary(maxSize: number): void {
    const snapshot = this.getSnapshot(maxSize);
    this.logger.info('Cache metrics summary', {
      hitRate: `${snapshot.hitRate}%`,
      utilization: `${snapshot.utilization}%`,
      hits: snapshot.hits,
      misses: snapshot.misses,
      evictions: snapshot.evictions,
      peakSize: snapshot.peakSize,
    });
  }
}

/**
 * Aggregate metrics across multiple caches
 */
export class AggregateMetricsCollector {
  private readonly collectors = new Map<string, CacheMetricsCollector<unknown, unknown>>();
  private readonly logger = createLogger('AggregateMetrics');

  /**
   * Register a metrics collector
   */
  register<K, V>(name: string, collector: CacheMetricsCollector<K, V>): void {
    this.collectors.set(name, collector as CacheMetricsCollector<unknown, unknown>);
  }

  /**
   * Unregister a metrics collector
   */
  unregister(name: string): void {
    this.collectors.delete(name);
  }

  /**
   * Get all snapshots
   */
  getAllSnapshots(maxSizes: Map<string, number>): Map<string, IMetricsSnapshot> {
    const snapshots = new Map<string, IMetricsSnapshot>();
    
    for (const [name, collector] of this.collectors) {
      const maxSize = maxSizes.get(name) ?? 0;
      snapshots.set(name, collector.getSnapshot(maxSize));
    }
    
    return snapshots;
  }

  /**
   * Log aggregate summary
   */
  logAggregateSummary(maxSizes: Map<string, number>): void {
    let totalHits = 0;
    let totalMisses = 0;
    let totalEvictions = 0;

    for (const [name, collector] of this.collectors) {
      const maxSize = maxSizes.get(name) ?? 0;
      const snapshot = collector.getSnapshot(maxSize);
      totalHits += snapshot.hits;
      totalMisses += snapshot.misses;
      totalEvictions += snapshot.evictions;
    }

    const total = totalHits + totalMisses;
    const overallHitRate = total > 0 ? (totalHits / total) * 100 : 0;

    this.logger.info('Aggregate cache metrics', {
      cacheCount: this.collectors.size,
      overallHitRate: `${Math.round(overallHitRate * 100) / 100}%`,
      totalHits,
      totalMisses,
      totalEvictions,
    });
  }
}

// Singleton aggregate collector
let aggregateCollector: AggregateMetricsCollector | null = null;

/**
 * Get the aggregate metrics collector singleton
 */
export function getAggregateMetricsCollector(): AggregateMetricsCollector {
  if (!aggregateCollector) {
    aggregateCollector = new AggregateMetricsCollector();
  }
  return aggregateCollector;
}
