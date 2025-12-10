/**
 * Video Encoding Utilities
 * Shared utilities for optimized video encoding with resource pooling and performance optimizations
 * Follows DRY principles and industry best practices for WebCodecs usage
 */

import { CANVAS_WIDTH, CANVAS_HEIGHT } from './canvasRenderer';

/**
 * Type-safe video encoding configuration
 */
export interface VideoEncodingConfig {
  width: number;
  height: number;
  fps: number;
  videoBitrate: number;
  audioBitrate: number;
  codec: string;
  audioCodec: string;
  keyframeInterval: number; // frames
}

/**
 * Default encoding configuration optimized for quality and performance
 */
export const DEFAULT_ENCODING_CONFIG: VideoEncodingConfig = {
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  fps: 30,
  videoBitrate: 6_000_000, // 6 Mbps
  audioBitrate: 128_000, // 128 kbps
  codec: 'avc1.4d002a', // Main Profile Level 4.2
  audioCodec: 'mp4a.40.2',
  keyframeInterval: 60, // 2 seconds at 30fps
};

/**
 * Resource pool for reusing expensive objects
 * Reduces memory allocation overhead and GC pressure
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

/**
 * Optimized VideoFrame creation with intelligent fallback chain
 * Prioritizes performance: canvas > ImageBitmap > ImageData
 */
export interface VideoFrameCreationOptions {
  timestamp: number; // microseconds
  canvas?: HTMLCanvasElement;
  imageData?: ImageData;
  imageBitmap?: ImageBitmap;
}

/**
 * Creates a VideoFrame using the most efficient method available
 * Tries methods in order: canvas (fastest) > ImageBitmap (medium) > ImageData (slowest but most compatible)
 */
export function createVideoFrame(
  options: VideoFrameCreationOptions,
  supportsImageBitmap: boolean = typeof createImageBitmap !== 'undefined'
): VideoFrame {
  const { timestamp, canvas, imageData, imageBitmap } = options;

  // Method 1: Direct canvas creation (fastest, no copy)
  if (canvas) {
    try {
      return new VideoFrame(canvas, { timestamp });
    } catch (e) {
      // Canvas direct creation failed, try next method
    }
  }

  // Method 2: ImageBitmap (efficient, works in most modern browsers)
  if (imageBitmap && supportsImageBitmap) {
    try {
      return new VideoFrame(imageBitmap, { timestamp });
    } catch (e) {
      // ImageBitmap failed, try next method
    }
  }

  // Method 3: ImageData (most compatible, required for node-webcodecs)
  if (imageData) {
    return new VideoFrame(imageData.data, {
      timestamp,
      format: 'RGBA',
      codedWidth: CANVAS_WIDTH,
      codedHeight: CANVAS_HEIGHT,
    });
  }

  throw new Error('No valid source provided for VideoFrame creation');
}

/**
 * Creates a VideoFrame from a canvas with optimal fallback chain
 * Handles browser compatibility and performance optimization
 */
export async function createVideoFrameFromCanvas(
  canvas: HTMLCanvasElement,
  timestamp: number,
  supportsImageBitmap: boolean = typeof createImageBitmap !== 'undefined'
): Promise<VideoFrame> {
  // Try direct canvas creation first (fastest)
  try {
    return new VideoFrame(canvas, { timestamp });
  } catch (e) {
    // Fallback to ImageBitmap (more efficient than ImageData)
    if (supportsImageBitmap) {
      try {
        const imageBitmap = await createImageBitmap(canvas);
        const frame = new VideoFrame(imageBitmap, { timestamp });
        imageBitmap.close();
        return frame;
      } catch (e2) {
        // Final fallback: ImageData (required for node-webcodecs)
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Failed to get canvas context');
        }
        const imageData = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        return new VideoFrame(imageData.data, {
          timestamp,
          format: 'RGBA',
          codedWidth: CANVAS_WIDTH,
          codedHeight: CANVAS_HEIGHT,
        });
      }
    } else {
      // No ImageBitmap support - use ImageData directly
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Failed to get canvas context');
      }
      const imageData = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      return new VideoFrame(imageData.data, {
        timestamp,
        format: 'RGBA',
        codedWidth: CANVAS_WIDTH,
        codedHeight: CANVAS_HEIGHT,
      });
    }
  }
}

/**
 * Validates canvas content to ensure rendering is working correctly
 * Only checks first frame to avoid performance impact
 */
export function validateCanvasContent(
  imageData: ImageData,
  frameIndex: number,
  isTestMode: boolean = false
): boolean {
  // Skip validation in test mode or for non-first frames
  if (isTestMode || frameIndex !== 0) {
    return true;
  }

  // Sample key pixels to detect rendering issues
  const samplePixels = [
    imageData.data[0],
    imageData.data[1],
    imageData.data[2],
    imageData.data[Math.floor(imageData.data.length / 4) * 4],
    imageData.data[Math.floor(imageData.data.length / 4) * 4 + 1],
    imageData.data[Math.floor(imageData.data.length / 4) * 4 + 2],
    imageData.data[imageData.data.length - 4],
    imageData.data[imageData.data.length - 3],
    imageData.data[imageData.data.length - 2],
  ];

  const allSame = samplePixels.every((val, i, arr) => Math.abs(val - arr[0]) < 2);
  const allZero = samplePixels.every((val) => val === 0);
  const allBackground = samplePixels.every((val) => val >= 249 && val <= 250);

  if (allSame || allZero || allBackground) {
    console.error('❌ ERROR: Canvas appears to have no image content!');
    return false;
  }

  console.log('✅ Canvas validation passed - images appear to be drawn');
  return true;
}

/**
 * Adaptive backpressure handler for encoders
 * Dynamically adjusts wait time based on queue size to prevent memory buildup
 */
export class BackpressureHandler {
  private consecutiveBackpressure: number = 0;
  private readonly isTestMode: boolean;

  constructor(isTestMode: boolean = false) {
    this.isTestMode = isTestMode;
  }

  async handle(encoder: { encodeQueueSize?: number }): Promise<void> {
    if (this.isTestMode || !encoder.encodeQueueSize) {
      return;
    }

    const queueSize = encoder.encodeQueueSize;
    if (queueSize > 10) {
      // High backpressure - wait longer with exponential backoff
      this.consecutiveBackpressure++;
      const delay = Math.min(50, this.consecutiveBackpressure * 5);
      await new Promise((r) => setTimeout(r, delay));
    } else if (queueSize > 5) {
      // Moderate backpressure - short wait
      this.consecutiveBackpressure = Math.max(0, this.consecutiveBackpressure - 1);
      await new Promise((r) => setTimeout(r, 10));
    } else {
      // No backpressure - reset counter
      this.consecutiveBackpressure = 0;
    }
  }

  reset(): void {
    this.consecutiveBackpressure = 0;
  }
}
