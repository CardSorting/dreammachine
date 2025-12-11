/**
 * Shared Rendering Utilities
 * Consolidates common image drawing, scaling, and rendering logic following DRY principles
 * Used across all renderers: StaticImageRenderer, VeoVideoRenderer, VeoTransitionRenderer
 */

import { CANVAS_WIDTH, CANVAS_HEIGHT } from './canvasConstants';

/**
 * Calculated image scaling parameters for fitting an image to canvas
 */
export interface ImageScaleParams {
  scale: number;
  scaledWidth: number;
  scaledHeight: number;
  x: number;
  y: number;
}

/**
 * Calculate optimal scaling and positioning for fitting an image to canvas
 * Maintains aspect ratio while covering the entire canvas (cover mode)
 */
export function calculateImageScale(
  imageWidth: number,
  imageHeight: number,
  canvasWidth: number = CANVAS_WIDTH,
  canvasHeight: number = CANVAS_HEIGHT
): ImageScaleParams {
  const scale = Math.max(canvasWidth / imageWidth, canvasHeight / imageHeight);
  const scaledWidth = imageWidth * scale;
  const scaledHeight = imageHeight * scale;
  const x = (canvasWidth / 2) - (scaledWidth / 2);
  const y = (canvasHeight / 2) - (scaledHeight / 2);

  return { scale, scaledWidth, scaledHeight, x, y };
}

/**
 * Draws an image to canvas with proper scaling and centering
 * Handles null/empty images gracefully
 */
export function drawImageToCanvas(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  image: HTMLImageElement | HTMLCanvasElement | null,
  opacity: number = 1,
  canvasWidth: number = CANVAS_WIDTH,
  canvasHeight: number = CANVAS_HEIGHT
): boolean {
  if (!image || !image.width || image.width === 0) {
    return false;
  }

  const { x, y, scaledWidth, scaledHeight } = calculateImageScale(
    image.width,
    image.height,
    canvasWidth,
    canvasHeight
  );

  ctx.globalAlpha = opacity;
  ctx.drawImage(image, x, y, scaledWidth, scaledHeight);
  ctx.globalAlpha = 1;

  return true;
}

/**
 * Fills canvas with background color
 */
export function fillCanvasBackground(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  color: string = '#fafaf9',
  width: number = CANVAS_WIDTH,
  height: number = CANVAS_HEIGHT
): void {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Draws ImageData to a temporary canvas and then to the target canvas
 * Used for video frame rendering from ImageData
 */
export function drawImageDataToCanvas(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  imageData: ImageData,
  canvasWidth: number = CANVAS_WIDTH,
  canvasHeight: number = CANVAS_HEIGHT
): void {
  // Create temporary canvas for ImageData
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = imageData.width;
  tempCanvas.height = imageData.height;
  const tempCtx = tempCanvas.getContext('2d');

  if (!tempCtx) {
    console.warn('Failed to create temporary canvas context');
    return;
  }

  // Put ImageData on temporary canvas
  tempCtx.putImageData(imageData, 0, 0);

  // Fill background
  fillCanvasBackground(ctx, '#fafaf9', canvasWidth, canvasHeight);

  // Calculate scale and draw
  const { x, y, scaledWidth, scaledHeight } = calculateImageScale(
    imageData.width,
    imageData.height,
    canvasWidth,
    canvasHeight
  );

  ctx.drawImage(tempCanvas, x, y, scaledWidth, scaledHeight);
}

/**
 * Creates a temporary canvas from ImageData
 * Useful for video frame rendering
 */
export function createCanvasFromImageData(imageData: ImageData): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Failed to create canvas context');
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}
