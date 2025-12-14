/**
 * Memory Management Configuration
 * Centralized configuration for all cache and memory management
 * 
 * @module services/shared/memory/config
 */

import { ICacheConfig } from './interfaces';

/**
 * Environment-aware configuration loader
 */
const isProduction = typeof process !== 'undefined' && process.env?.NODE_ENV === 'production';
const isTestMode = typeof process !== 'undefined' && 
  (process.env?.NODE_ENV === 'test' || process.env?.VITEST === 'true');

/**
 * Memory configuration for different cache types
 */
export const MemoryConfig = {
  /**
   * Resource cache (React Suspense)
   * Used for general async resource caching
   */
  resourceCache: {
    maxSize: isProduction ? 30 : 50,
    cleanupThreshold: 0.8,
    ttlMs: 0, // No TTL - managed by LRU
    enableMetrics: !isProduction,
    componentName: 'ResourceCache',
  } satisfies ICacheConfig,

  /**
   * Image element cache (HTMLImageElement)
   * Used for video rendering - memory critical
   */
  imageElementCache: {
    maxSize: 15, // Strict limit for memory
    cleanupThreshold: 0.7, // Cleanup earlier
    ttlMs: 0,
    enableMetrics: true,
    componentName: 'ImageElementCache',
  } satisfies ICacheConfig,

  /**
   * Video resource cache
   * Used for video rendering coordination
   */
  videoResourceCache: {
    maxSize: 10, // Very strict for OOM prevention
    cleanupThreshold: 0.6,
    ttlMs: 0,
    enableMetrics: true,
    componentName: 'VideoResourceCache',
  } satisfies ICacheConfig,

  /**
   * Image data cache (base64/URLs)
   * Less memory-intensive than HTMLImageElement
   */
  imageDataCache: {
    maxSize: isProduction ? 50 : 100,
    cleanupThreshold: 0.8,
    ttlMs: 5 * 60 * 1000, // 5 minute TTL
    enableMetrics: true,
    componentName: 'ImageDataCache',
  } satisfies ICacheConfig,
} as const;

/**
 * Buffer configuration for sliding window caches
 */
export const BufferConfig = {
  /** Images to keep behind current position */
  lookbackBuffer: 1,
  /** Images to prefetch ahead */
  lookaheadBuffer: 2,
  /** Total window size */
  windowSize: 2,
  /** Max prefetch at initialization */
  maxInitialPrefetch: 3,
} as const;

/**
 * Memory pressure thresholds
 */
export const MemoryPressureConfig = {
  /** Warning threshold (percentage of heap used) */
  warningThreshold: 0.7,
  /** Critical threshold - trigger aggressive cleanup */
  criticalThreshold: 0.85,
  /** Check interval in ms */
  checkIntervalMs: 5000,
  /** Enable memory monitoring */
  enabled: !isTestMode,
} as const;

/**
 * Get cache config by type with optional overrides
 */
export function getCacheConfig(
  type: keyof typeof MemoryConfig,
  overrides?: Partial<ICacheConfig>
): ICacheConfig {
  const baseConfig = MemoryConfig[type];
  if (!overrides) return baseConfig;

  return {
    ...baseConfig,
    ...overrides,
  };
}

/**
 * Calculate effective cleanup count
 */
export function calculateCleanupCount(
  currentSize: number,
  maxSize: number,
  threshold: number
): number {
  const targetSize = Math.floor(maxSize * threshold);
  return Math.max(0, currentSize - targetSize);
}
