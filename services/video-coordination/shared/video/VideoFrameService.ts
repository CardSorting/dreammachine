/**
 * Video Frame Service
 * Unified frame creation and validation with optimal fallback chain
 */

import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../rendering/canvasConstants';

/**
 * Video frame service interface
 */
export interface IVideoFrameService {
  /**
   * Create a VideoFrame from a canvas
   * @param canvas - Canvas element
   * @param timestamp - Timestamp in microseconds
   * @returns VideoFrame instance
   */
  createFrameFromCanvas(
    canvas: HTMLCanvasElement,
    timestamp: number
  ): Promise<VideoFrame>;

  /**
   * Validate canvas content
   * @param imageData - Image data to validate
   * @param frameIndex - Frame index
   * @param isTestMode - Whether in test mode
   * @returns Validation result
   */
  validateCanvasContent(
    imageData: ImageData,
    frameIndex: number,
    isTestMode: boolean
  ): boolean;
}

/**
 * Video frame service implementation
 */
export class VideoFrameService implements IVideoFrameService {
  private readonly supportsImageBitmap: boolean;

  constructor() {
    this.supportsImageBitmap = typeof createImageBitmap !== 'undefined';
  }

  /**
   * Create a VideoFrame from a canvas with optimal fallback chain
   * Tries methods in order: canvas (fastest) > ImageBitmap (medium) > ImageData (slowest but most compatible)
   */
  async createFrameFromCanvas(
    canvas: HTMLCanvasElement,
    timestamp: number
  ): Promise<VideoFrame> {
    // Method 1: Direct canvas creation (fastest, no copy)
    try {
      return new VideoFrame(canvas, { timestamp });
    } catch (e) {
      // Canvas direct creation failed, try next method
    }

    // Method 2: ImageBitmap (efficient, works in most modern browsers)
    if (this.supportsImageBitmap) {
      try {
        const imageBitmap = await createImageBitmap(canvas);
        const frame = new VideoFrame(imageBitmap, { timestamp });
        imageBitmap.close();
        return frame;
      } catch (e2) {
        // ImageBitmap failed, try next method
      }
    }

    // Method 3: ImageData (most compatible, required for node-webcodecs)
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

  /**
   * Validate canvas content to ensure rendering is working correctly
   * Only checks first frame to avoid performance impact
   */
  validateCanvasContent(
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
   * Calculate timestamp in microseconds from frame index and FPS
   */
  calculateTimestamp(frameIndex: number, fps: number): number {
    const timeInSeconds = frameIndex / fps;
    return timeInSeconds * 1_000_000; // Convert to microseconds
  }
}
