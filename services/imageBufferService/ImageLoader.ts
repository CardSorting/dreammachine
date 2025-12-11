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
   * 
   * @param imageData - Image data (URL or base64 string)
   * @returns Promise resolving to HTMLImageElement or null on error
   */
  async load(imageData: string): Promise<HTMLImageElement | null> {
    if (!imageData) {
      return null;
    }

    // Get properly formatted image source using consolidated utility
    const imageSource = getImageSource(imageData);

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      
      img.onload = () => {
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
        console.error('Failed to load image:', imageSource.substring(0, 100));
        resolve(null);
      };
      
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
