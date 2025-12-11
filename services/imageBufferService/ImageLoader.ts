/**
 * Handles loading of images into HTMLImageElement instances
 * Manages image loading lifecycle and error handling
 * 
 * @module services/imageBufferService/ImageLoader
 */

import { getImageSource } from '../../utils/imageUtils';
import { ImageBufferConfig } from './types';

/**
 * Loads image data into HTMLImageElement instances
 * Handles both URL and base64 image sources
 */
export class ImageLoader {
  constructor(private readonly config: ImageBufferConfig) {}

  /**
   * Loads an image from image data (URL or base64)
   * Includes timeout and abort signal support to prevent hanging
   * 
   * @param imageData - Image data (URL or base64 string)
   * @param abortSignal - Optional abort signal to cancel loading
   * @param timeoutMs - Timeout in milliseconds (default: 15000 for URLs, no timeout for base64)
   * @returns Promise resolving to HTMLImageElement or null on error/timeout
   */
  async load(
    imageData: string,
    abortSignal?: AbortSignal,
    timeoutMs?: number
  ): Promise<HTMLImageElement | null> {
    if (!imageData) {
      return null;
    }

    // Check abort signal before starting
    if (abortSignal?.aborted) {
      return null;
    }

    // Get properly formatted image source using consolidated utility
    const imageSource = getImageSource(imageData);
    
    // Determine timeout: base64 images load instantly, URLs may need timeout
    const isUrl = imageSource.startsWith('http://') || imageSource.startsWith('https://');
    const effectiveTimeout = timeoutMs ?? (isUrl ? 15000 : 0); // 15s for URLs, no timeout for base64

    return new Promise((resolve) => {
      // Set up timeout if needed
      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      
      const cleanup = () => {
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        // Remove event listeners
        if (img.onload) img.onload = null;
        if (img.onerror) img.onerror = null;
      };

      const onAbort = () => {
        cleanup();
        resolve(null);
      };

      // Set up abort listener
      if (abortSignal) {
        abortSignal.addEventListener('abort', onAbort);
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      
      img.onload = () => {
        cleanup();
        if (abortSignal) {
          abortSignal.removeEventListener('abort', onAbort);
        }

        // Validate image dimensions
        if (img.width > 0 && img.height > 0) {
          resolve(img);
        } else {
          // Wait a bit more for image to fully load
          // This handles edge cases with some image formats
          setTimeout(() => {
            resolve(img);
          }, 10);
        }
      };
      
      img.onerror = () => {
        cleanup();
        if (abortSignal) {
          abortSignal.removeEventListener('abort', onAbort);
        }
        // Only log errors for URLs (not base64) to reduce noise
        if (isUrl) {
          console.warn(`⚠️  Image load error: ${imageSource.substring(0, 80)}${imageSource.length > 80 ? '...' : ''}`);
        }
        resolve(null);
      };
      
      // Set up timeout for URL images
      if (effectiveTimeout > 0) {
        timeoutId = setTimeout(() => {
          cleanup();
          if (abortSignal) {
            abortSignal.removeEventListener('abort', onAbort);
          }
          console.warn(
            `⏱️  Image load timeout after ${effectiveTimeout}ms: ${imageSource.substring(0, 60)}${imageSource.length > 60 ? '...' : ''}`
          );
          resolve(null);
        }, effectiveTimeout);
      }
      
      img.src = imageSource;
      
      // In test mode, Image mock triggers onload immediately
      // This is handled by the test environment
    });
  }

  /**
   * Checks if test mode is enabled
   */
  private isTestMode(): boolean {
    return this.config.isTestMode || (
      typeof process !== 'undefined' &&
      (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true')
    );
  }
}
