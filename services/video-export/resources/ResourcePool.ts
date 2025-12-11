/**
 * Resource Pool
 * Moved from utils for better organization
 * Reuses expensive objects to reduce memory allocation overhead and GC pressure
 */

import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../../video-coordination/shared/rendering/canvasConstants';

/**
 * Generic resource pool for reusing expensive objects
 */
export class ResourcePool<T> {
  private available: T[] = [];
  private inUse: Set<T> = new Set();
  private factory: () => T;
  private maxSize: number;

  constructor(factory: () => T, maxSize: number = 5) {
    this.factory = factory;
    this.maxSize = maxSize;
  }

  acquire(): T {
    let resource = this.available.pop();
    if (!resource) {
      resource = this.factory();
    }
    this.inUse.add(resource);
    return resource;
  }

  release(resource: T): void {
    if (this.inUse.has(resource)) {
      this.inUse.delete(resource);
      if (this.available.length < this.maxSize) {
        this.available.push(resource);
      }
    }
  }

  clear(): void {
    this.available = [];
    this.inUse.clear();
  }
}

/**
 * Canvas resource pool for frame rendering
 */
export class CanvasPool {
  private pool: ResourcePool<HTMLCanvasElement>;
  private contextPool: Map<HTMLCanvasElement, CanvasRenderingContext2D> = new Map();

  constructor(maxSize: number = 3) {
    this.pool = new ResourcePool(
      () => {
        const canvas = document.createElement('canvas');
        canvas.width = CANVAS_WIDTH;
        canvas.height = CANVAS_HEIGHT;
        return canvas;
      },
      maxSize
    );
  }

  acquire(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    const canvas = this.pool.acquire();
    let ctx = this.contextPool.get(canvas);
    if (!ctx) {
      ctx = canvas.getContext('2d', { alpha: false }) ?? undefined;
      if (!ctx) {
        throw new Error('Failed to create canvas context');
      }
      this.contextPool.set(canvas, ctx);
    }
    // Clear canvas before use
    ctx.fillStyle = '#fafaf9';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    return { canvas, ctx };
  }

  release(canvas: HTMLCanvasElement): void {
    this.pool.release(canvas);
  }

  clear(): void {
    this.pool.clear();
    this.contextPool.clear();
  }
}
