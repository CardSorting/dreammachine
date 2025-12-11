/**
 * Manages in-memory cache of HTMLImageElement instances
 * Handles cleanup and memory management
 * 
 * @module services/imageBufferService/ImageCacheManager
 */

import { ImageBufferConfig } from './types';

/**
 * Manages the in-memory cache of loaded images
 * Implements cleanup strategies to prevent memory leaks
 */
export class ImageCacheManager {
  private readonly cache = new Map<number, HTMLImageElement>();
  private readonly pending = new Map<number, Promise<HTMLImageElement | null>>();

  constructor(private readonly config: ImageBufferConfig) {}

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
   * Sets a cached image
   */
  set(index: number, image: HTMLImageElement): void {
    this.cache.set(index, image);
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
    const minIndex = currentIndex - this.config.lookbackBuffer;
    const maxIndex = currentIndex + this.config.windowSize + this.config.lookaheadBuffer;

    for (const key of this.cache.keys()) {
      if (key < minIndex || key > maxIndex) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Clears all cached images
   */
  clear(): void {
    this.cache.clear();
    this.pending.clear();
  }

  /**
   * Gets the current cache size
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Gets all cached indices
   */
  getCachedIndices(): number[] {
    return Array.from(this.cache.keys());
  }
}
