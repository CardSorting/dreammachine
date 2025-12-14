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
  MemoryConfig,
  type IMetricsSnapshot,
} from '../shared/memory';
import { getRenderingStateTracker } from './RenderingStateTracker';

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
   * Cleans up images outside the active window with priority-based eviction
   * Protects images in the active rendering window during video export
   * Uses progressive cleanup to avoid evicting images still needed
   */
  cleanup(currentIndex: number, force?: boolean): number {
    const renderingTracker = getRenderingStateTracker();
    const isRendering = renderingTracker.getIsRendering();
    const protectedWindow = renderingTracker.getProtectedWindow();
    
    // If rendering, use priority-based cleanup that protects active window
    if (isRendering && !force) {
      return this.cleanupWithProtection(currentIndex, protectedWindow);
    }
    
    // Normal cleanup when not rendering
    const totalBuffer = 
      this.bufferConfig.lookbackBuffer + 
      this.bufferConfig.windowSize + 
      this.bufferConfig.lookaheadBuffer;
    
    return this.cache.cleanupAroundPosition(currentIndex, totalBuffer);
  }

  /**
   * Priority-based cleanup that protects images in the rendering window
   * Only evicts images that are definitely not needed
   */
  private cleanupWithProtection(
    currentIndex: number, 
    protectedWindow: ReadonlySet<number>
  ): number {
    const cachedIndices = this.getCachedIndices();
    const maxSize = this.maxSize();
    const currentSize = this.size();
    
    // If we're under capacity, no cleanup needed
    if (currentSize < maxSize * 0.8) {
      return 0;
    }
    
    // Calculate buffer window
    const totalBuffer = 
      this.bufferConfig.lookbackBuffer + 
      this.bufferConfig.windowSize + 
      this.bufferConfig.lookaheadBuffer;
    
    const minIndex = currentIndex - totalBuffer;
    const maxIndex = currentIndex + totalBuffer;
    
    // Find indices to evict (outside buffer AND not protected)
    const indicesToEvict: number[] = [];
    
    for (const index of cachedIndices) {
      const isOutsideBuffer = index < minIndex || index > maxIndex;
      const isNotProtected = !protectedWindow.has(index);
      
      // Only evict if outside buffer AND not in protected window
      if (isOutsideBuffer && isNotProtected) {
        indicesToEvict.push(index);
      }
    }
    
    // Progressive eviction: only evict a few at a time
    const maxEvictions = Math.max(1, Math.floor(maxSize * 0.2)); // Evict up to 20% at a time
    const toEvict = indicesToEvict.slice(0, maxEvictions);
    
    let evictedCount = 0;
    for (const index of toEvict) {
      // Use the cache's delete method to properly evict entries
      if (this.cache.delete(index)) {
        evictedCount++;
      }
    }
    
    return evictedCount;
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
   * Gets the maximum cache size
   */
  maxSize(): number {
    return MemoryConfig.imageElementCache.maxSize;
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
