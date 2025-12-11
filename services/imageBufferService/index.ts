/**
 * ImageBufferService - Main facade for image buffering and caching
 * 
 * Manages lazy loading and caching of images for the video renderer.
 * Ensures we don't hold 200+ high-res images in memory at once.
 * Supports both 1:1 (square) and 9:16 (portrait) image formats.
 * 
 * @module services/imageBufferService
 */

export { ImageBufferService } from './ImageBufferService';
export type { ImageBufferConfig } from './types';
export { DEFAULT_CONFIG } from './types';
