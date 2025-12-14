/**
 * Memory Management Configuration
 * Centralized configuration for all cache and memory management
 * 
 * Design Principles (from oom.doc):
 * - Never cache high-entropy frames
 * - Prefer dropping frames over accumulating them
 * - Bound concurrency aggressively
 * - Release resources immediately after use
 * - Treat memory as unknowable; respond to pressure instead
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
 * AGGRESSIVE LIMITS: These are intentionally low to prevent OOM
 */
export const MemoryConfig = {
  /**
   * Resource cache (React Suspense)
   * Used for general async resource caching
   */
  resourceCache: {
    maxSize: isProduction ? 20 : 30,  // Reduced from 30/50
    cleanupThreshold: 0.6,             // Cleanup at 60% (was 80%)
    ttlMs: 0, // No TTL - managed by LRU
    enableMetrics: !isProduction,
    componentName: 'ResourceCache',
  } satisfies ICacheConfig,

  /**
   * Image element cache (HTMLImageElement)
   * Used for video rendering - MEMORY CRITICAL
   * HTMLImageElement holds decoded bitmap data in opaque GPU memory
   */
  imageElementCache: {
    maxSize: 8,                        // Reduced from 15 - very aggressive
    cleanupThreshold: 0.5,             // Cleanup at 50% (was 70%)
    ttlMs: 0,
    enableMetrics: true,
    componentName: 'ImageElementCache',
  } satisfies ICacheConfig,

  /**
   * Video resource cache
   * Used for video rendering coordination
   */
  videoResourceCache: {
    maxSize: 5,                        // Reduced from 10 - minimal footprint
    cleanupThreshold: 0.4,             // Cleanup at 40% (was 60%)
    ttlMs: 0,
    enableMetrics: true,
    componentName: 'VideoResourceCache',
  } satisfies ICacheConfig,

  /**
   * Image data cache (base64/URLs)
   * Less memory-intensive than HTMLImageElement
   */
  imageDataCache: {
    maxSize: isProduction ? 30 : 50,   // Reduced from 50/100
    cleanupThreshold: 0.6,              // Cleanup at 60% (was 80%)
    ttlMs: 2 * 60 * 1000,               // 2 minute TTL (was 5 minutes)
    enableMetrics: true,
    componentName: 'ImageDataCache',
  } satisfies ICacheConfig,
} as const;

/**
 * Buffer configuration for sliding window caches
 * BALANCED: Keep enough images for video rendering without OOM
 * During video rendering, we need to keep multiple pages in memory
 * since frames are rendered sequentially but may reference different pages
 */
export const BufferConfig = {
  /** Images to keep behind current position */
  lookbackBuffer: 2,                   // Keep 2 pages behind for crossfades and transitions
  /** Images to prefetch ahead */
  lookaheadBuffer: 3,                  // Keep 3 pages ahead for smooth rendering
  /** Total window size */
  windowSize: 2,                       // Current page + buffer
  /** Max prefetch at initialization */
  maxInitialPrefetch: 3,               // Prefetch first 3 images to start rendering quickly
} as const;

/**
 * Memory pressure thresholds
 * EARLY WARNING: React early to avoid hitting limits
 */
export const MemoryPressureConfig = {
  /** Warning threshold (percentage of heap used) */
  warningThreshold: 0.6,               // Reduced from 0.7 - warn earlier
  /** Critical threshold - trigger aggressive cleanup */
  criticalThreshold: 0.75,             // Reduced from 0.85 - act earlier
  /** Check interval in ms */
  checkIntervalMs: 2000,               // Reduced from 5000 - check more often
  /** Enable memory monitoring */
  enabled: !isTestMode,
} as const;

/**
 * Concurrency limits
 * AGGRESSIVE BOUNDS: Prevent overwhelming the system
 */
export const ConcurrencyConfig = {
  /** Maximum concurrent image loads */
  maxConcurrentImageLoads: 2,
  /** Maximum concurrent image generations */
  maxConcurrentGenerations: 2,
  /** Maximum queued frames before dropping */
  maxQueuedFrames: 3,
  /** Maximum prefetch operations */
  maxPrefetchOperations: 1,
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
