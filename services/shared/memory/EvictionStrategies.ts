/**
 * Cache Eviction Strategies
 * Implements Strategy pattern for different eviction algorithms
 * 
 * @module services/shared/memory/EvictionStrategies
 */

import {
  IEvictionStrategy,
  ICacheEntry,
  EvictionContext,
} from './interfaces';

/**
 * LRU (Least Recently Used) Eviction Strategy
 * Evicts entries that haven't been accessed recently
 */
export class LRUEvictionStrategy<K, V> implements IEvictionStrategy<K, V> {
  readonly name = 'LRU';

  selectForEviction(
    entries: Map<K, ICacheEntry<V>>,
    countToEvict: number,
    context?: EvictionContext
  ): K[] {
    if (countToEvict <= 0 || entries.size === 0) {
      return [];
    }

    const protectedKeys = context?.protectedKeys ?? new Set();

    // Sort by last accessed time (oldest first)
    const sortedEntries = Array.from(entries.entries())
      .filter(([key]) => !protectedKeys.has(key))
      .sort((a, b) => a[1].lastAccessedAt - b[1].lastAccessedAt);

    return sortedEntries
      .slice(0, countToEvict)
      .map(([key]) => key);
  }
}

/**
 * LFU (Least Frequently Used) Eviction Strategy
 * Evicts entries with lowest access count
 */
export class LFUEvictionStrategy<K, V> implements IEvictionStrategy<K, V> {
  readonly name = 'LFU';

  selectForEviction(
    entries: Map<K, ICacheEntry<V>>,
    countToEvict: number,
    context?: EvictionContext
  ): K[] {
    if (countToEvict <= 0 || entries.size === 0) {
      return [];
    }

    const protectedKeys = context?.protectedKeys ?? new Set();

    // Sort by access count (lowest first), then by age
    const sortedEntries = Array.from(entries.entries())
      .filter(([key]) => !protectedKeys.has(key))
      .sort((a, b) => {
        const countDiff = a[1].accessCount - b[1].accessCount;
        if (countDiff !== 0) return countDiff;
        // Tie-breaker: older entries evicted first
        return a[1].createdAt - b[1].createdAt;
      });

    return sortedEntries
      .slice(0, countToEvict)
      .map(([key]) => key);
  }
}

/**
 * Distance-Based Eviction Strategy
 * Evicts entries furthest from current position
 * Ideal for sequential access patterns (video rendering, pagination)
 */
export class DistanceEvictionStrategy implements IEvictionStrategy<number, unknown> {
  readonly name = 'Distance';

  selectForEviction(
    entries: Map<number, ICacheEntry<unknown>>,
    countToEvict: number,
    context?: EvictionContext
  ): number[] {
    if (countToEvict <= 0 || entries.size === 0) {
      return [];
    }

    const currentPosition = context?.currentPosition ?? 0;
    const protectedKeys = context?.protectedKeys ?? new Set();

    // Sort by distance from current position (furthest first)
    const sortedEntries = Array.from(entries.keys())
      .filter(key => !protectedKeys.has(key))
      .map(key => ({
        key,
        distance: Math.abs(key - currentPosition),
      }))
      .sort((a, b) => b.distance - a.distance);

    return sortedEntries
      .slice(0, countToEvict)
      .map(item => item.key);
  }
}

/**
 * TTL-Based Eviction Strategy
 * Evicts expired entries first, then falls back to LRU
 */
export class TTLEvictionStrategy<K, V> implements IEvictionStrategy<K, V> {
  readonly name = 'TTL';

  constructor(private readonly ttlMs: number) {}

  selectForEviction(
    entries: Map<K, ICacheEntry<V>>,
    countToEvict: number,
    context?: EvictionContext
  ): K[] {
    if (countToEvict <= 0 || entries.size === 0) {
      return [];
    }

    const now = Date.now();
    const protectedKeys = context?.protectedKeys ?? new Set();

    const keysToEvict: K[] = [];

    // First, collect expired entries
    for (const [key, entry] of entries) {
      if (protectedKeys.has(key)) continue;
      
      const age = now - entry.createdAt;
      if (age > this.ttlMs) {
        keysToEvict.push(key);
        if (keysToEvict.length >= countToEvict) {
          return keysToEvict;
        }
      }
    }

    // If not enough expired, fall back to LRU
    if (keysToEvict.length < countToEvict) {
      const remaining = countToEvict - keysToEvict.length;
      const keysToEvictSet = new Set(keysToEvict);
      
      const sortedByAccess = Array.from(entries.entries())
        .filter(([key]) => !protectedKeys.has(key) && !keysToEvictSet.has(key))
        .sort((a, b) => a[1].lastAccessedAt - b[1].lastAccessedAt)
        .slice(0, remaining)
        .map(([key]) => key);

      keysToEvict.push(...sortedByAccess);
    }

    return keysToEvict;
  }
}

/**
 * Composite Eviction Strategy
 * Combines multiple strategies with weighted scoring
 */
export class CompositeEvictionStrategy<K, V> implements IEvictionStrategy<K, V> {
  readonly name = 'Composite';

  constructor(
    private readonly strategies: Array<{
      strategy: IEvictionStrategy<K, V>;
      weight: number;
    }>
  ) {
    if (strategies.length === 0) {
      throw new Error('At least one strategy is required');
    }
  }

  selectForEviction(
    entries: Map<K, ICacheEntry<V>>,
    countToEvict: number,
    context?: EvictionContext
  ): K[] {
    if (countToEvict <= 0 || entries.size === 0) {
      return [];
    }

    // Get eviction candidates from each strategy with scores
    const scores = new Map<K, number>();

    for (const { strategy, weight } of this.strategies) {
      const candidates = strategy.selectForEviction(entries, entries.size, context);
      
      // Score based on position in eviction order (earlier = higher score)
      candidates.forEach((key, index) => {
        const positionScore = (candidates.length - index) / candidates.length;
        const weightedScore = positionScore * weight;
        scores.set(key, (scores.get(key) ?? 0) + weightedScore);
      });
    }

    // Sort by total score (highest = most likely to evict)
    const sorted = Array.from(scores.entries())
      .sort((a, b) => b[1] - a[1]);

    return sorted
      .slice(0, countToEvict)
      .map(([key]) => key);
  }
}

/**
 * Factory for creating eviction strategies
 */
export const EvictionStrategyFactory = {
  /**
   * Create LRU strategy (default for most caches)
   */
  createLRU<K, V>(): IEvictionStrategy<K, V> {
    return new LRUEvictionStrategy<K, V>();
  },

  /**
   * Create LFU strategy
   */
  createLFU<K, V>(): IEvictionStrategy<K, V> {
    return new LFUEvictionStrategy<K, V>();
  },

  /**
   * Create distance-based strategy (for sequential access)
   */
  createDistance(): IEvictionStrategy<number, unknown> {
    return new DistanceEvictionStrategy();
  },

  /**
   * Create TTL-based strategy
   */
  createTTL<K, V>(ttlMs: number): IEvictionStrategy<K, V> {
    return new TTLEvictionStrategy<K, V>(ttlMs);
  },

  /**
   * Create composite strategy with LRU + Distance
   * Ideal for video rendering
   */
  createVideoOptimized(): IEvictionStrategy<number, unknown> {
    return new CompositeEvictionStrategy([
      { strategy: new DistanceEvictionStrategy(), weight: 0.7 },
      { strategy: new LRUEvictionStrategy<number, unknown>(), weight: 0.3 },
    ]);
  },
};
