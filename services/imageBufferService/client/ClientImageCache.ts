/**
 * Client-Side Image Cache Service
 * Implements IUnifiedImageCache using API routes
 * No server dependencies - all cache operations go through HTTP API
 * 
 * @module services/imageBufferService/client/ClientImageCache
 */

import type { IUnifiedImageCache } from '../interfaces/IUnifiedImageCache';
import type { ImageFormat } from '../types';
import { getImageGenerationConfig } from '../config/ImageGenerationConfig';

/**
 * Client-side image cache service
 * Uses API routes to communicate with server cache
 */
export class ClientImageCache implements IUnifiedImageCache {
  private readonly config = getImageGenerationConfig();

  /**
   * Get cached image data
   */
  async get(
    cacheKey: string,
    storyId?: string,
    pageIndex?: number,
    format?: ImageFormat,
    promptHash?: string
  ): Promise<string | null> {
    try {
      const params = new URLSearchParams();
      if (storyId) params.append('storyId', storyId);
      if (pageIndex !== undefined) params.append('pageIndex', pageIndex.toString());
      if (format) params.append('format', format);
      if (promptHash) params.append('promptHash', promptHash);
      params.append('cacheKey', cacheKey);

      const response = await fetch(
        `${this.config.apiBaseUrl}/api/cache/images?${params.toString()}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.status === 404) {
        return null;
      }

      if (!response.ok) {
        console.warn(`Failed to get cached image: ${response.statusText}`);
        return null;
      }

      const data = await response.json();
      return data.imageUrl || null;
    } catch (error) {
      // Fail gracefully - cache operations are optional
      console.warn('Cache get operation failed:', error);
      return null;
    }
  }

  /**
   * Set cached image data
   */
  async set(
    cacheKey: string,
    value: string,
    storyId?: string,
    pageIndex?: number,
    format?: ImageFormat,
    promptHash?: string
  ): Promise<void> {
    try {
      await fetch(`${this.config.apiBaseUrl}/api/cache/images`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cacheKey,
          imageUrl: value,
          storyId,
          pageIndex,
          format,
          promptHash,
        }),
      });
    } catch (error) {
      // Fail gracefully - cache operations are optional
      console.warn('Cache set operation failed:', error);
    }
  }

  /**
   * Check if image exists in cache
   */
  async exists(
    cacheKey: string,
    storyId?: string,
    pageIndex?: number,
    format?: ImageFormat,
    promptHash?: string
  ): Promise<boolean> {
    const result = await this.get(cacheKey, storyId, pageIndex, format, promptHash);
    return result !== null;
  }
}
