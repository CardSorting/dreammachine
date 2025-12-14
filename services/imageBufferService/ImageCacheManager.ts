/**
 * Image Cache Manager
 * Manages in-memory cache of HTMLImageElement instances
 * Delegates to unified ImageElementCache for core caching logic
 * 
 * @module services/imageBufferService/ImageCacheManager
 */

import { ImageBufferConfig } from './types';
import { 
  ImageElementCache, 
  BufferConfig,
  type IMetricsSnapshot,
} from '../shared/memory';

/**
 * Image Cache Manager
 * Adapter that provides ImageBufferService-specific interface
 * while delegating to the unified ImageElementCache
 */
export class ImageCacheManager {
  private readonly cache: ImageElementCache;
  private readonly pending = new Map<number, Promise<HTMLImageElement | null>>();
  private readonly bufferConfig: {
    lookbackBuffer: number;
    lookaheadBuffer: number;
    windowSize: number;
  };

  constructor(config: ImageBufferConfig) {
    // Use unified ImageElementCache with configuration
    this.cache = new ImageElementCache({
      componentName: 'ImageBufferCache',
    });

    // Store buffer config for cleanup calculations
    this.bufferConfig = {
      lookbackBuffer: config.lookbackBuffer ?? BufferConfig.lookbackBuffer,
      lookaheadBuffer: config.lookaheadBuffer ?? BufferConfig.lookaheadBuffer,
      windowSize: config.windowSize ?? BufferConfig.windowSize,
    };
  }

  /**
   * Checks if an image is cached
   */
  has(index: number): boolean {
    return this.cache.has(index);
  }

  /**
   * Gets a cached image
   */
  get(index: number): HTMLImageElement | undefined {
    return this.cache.get(index);
  }

  /**
   * Sets a cached image with automatic eviction
   */
  set(index: number, image: HTMLImageElement): void {
    this.cache.setWithEviction(index, image);
  }

  /**
   * Checks if an image is currently being loaded
   */
  isPending(index: number): boolean {
    return this.pending.has(index);
  }

  /**
   * Gets a pending promise
   */
  getPending(index: number): Promise<HTMLImageElement | null> | undefined {
    return this.pending.get(index);
  }

  /**
   * Sets a pending promise
   */
  setPending(index: number, promise: Promise<HTMLImageElement | null>): void {
    this.pending.set(index, promise);
  }

  /**
   * Removes a pending promise
   */
  removePending(index: number): void {
    this.pending.delete(index);
  }

  /**
   * Cleans up images outside the active window
   * Keeps images within [currentIndex - lookbackBuffer, currentIndex + windowSize + lookaheadBuffer]
   */
  cleanup(currentIndex: number): void {
    const totalBuffer = 
      this.bufferConfig.lookbackBuffer + 
      this.bufferConfig.windowSize + 
      this.bufferConfig.lookaheadBuffer;
    
    this.cache.cleanupAroundPosition(currentIndex, totalBuffer);
  }

  /**
   * Clears all cached images with proper disposal
   */
  clear(): void {
    this.cache.clear();
    this.pending.clear();
  }

  /**
   * Gets the current cache size
   */
  size(): number {
    return this.cache.size();
  }

  /**
   * Gets all cached indices
   */
  getCachedIndices(): number[] {
    return this.cache.keys();
  }

  /**
   * Get cache metrics for observability
   */
  getMetrics(): IMetricsSnapshot {
    return this.cache.getMetrics();
  }

  /**
   * Get estimated memory usage
   */
  getMemoryUsage(): { images: number; estimatedBytes: number } {
    return this.cache.getEstimatedMemoryUsage();
  }

  /**
   * Dispose the cache manager
   */
  dispose(): void {
    this.cache.dispose();
    this.pending.clear();
  }
}
