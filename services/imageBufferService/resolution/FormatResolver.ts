/**
 * Format Resolver
 * Handles image format selection and fallback logic
 * Single responsibility for all format-related decisions
 * 
 * @module services/imageBufferService/resolution/FormatResolver
 */

import type { Story } from '../../../types';
import type { ImageFormat } from '../types';

/**
 * Result of format resolution from page data
 */
export interface ImageDataResult {
  data: string;
  format: ImageFormat;
}

/**
 * Format resolver service
 * Handles format selection and fallback logic
 */
export class FormatResolver {
  /**
   * Resolve image data from page object
   * Handles portrait/square format selection with automatic fallback
   * 
   * @param page - Story page
   * @param preferredFormat - Preferred format
   * @returns Image data result or null if not found
   */
  resolveFromPage(
    page: Story['pages'][0],
    preferredFormat: ImageFormat
  ): ImageDataResult | null {
    if (preferredFormat === 'portrait') {
      // Prefer portrait, automatically fallback to square if unavailable
      if (page.imageDataPortrait) {
        return { data: page.imageDataPortrait, format: 'portrait' };
      }
      if (page.imageData) {
        return { data: page.imageData, format: 'square' };
      }
    } else {
      // Use square format
      if (page.imageData) {
        return { data: page.imageData, format: 'square' };
      }
    }

    return null;
  }

  /**
   * Get the fallback format for a given format
   * 
   * @param format - Current format
   * @returns Fallback format
   */
  getFallbackFormat(format: ImageFormat): ImageFormat {
    return format === 'portrait' ? 'square' : 'portrait';
  }

  /**
   * Check if fallback should be attempted
   * 
   * @param preferredFormat - Preferred format
   * @param availableFormats - Available formats
   * @returns True if fallback should be attempted
   */
  shouldFallback(preferredFormat: ImageFormat, availableFormats: ImageFormat[]): boolean {
    if (preferredFormat === 'portrait' && !availableFormats.includes('portrait')) {
      return availableFormats.includes('square');
    }
    return false;
  }

  /**
   * Get preferred format based on configuration
   * 
   * @param usePortrait - Whether portrait format is preferred
   * @returns Preferred format
   */
  getPreferredFormat(usePortrait: boolean): ImageFormat {
    return usePortrait ? 'portrait' : 'square';
  }
}
