/**
 * Client Cache Factory
 * Factory for creating client-side cache services
 * Uses API routes for all cache operations
 * 
 * @module services/imageBufferService/cache/ClientCacheFactory
 */

import type { IUnifiedImageCache } from '../interfaces/IUnifiedImageCache';
import { ClientImageCache } from '../client/ClientImageCache';

/**
 * Factory for creating client-side image cache services
 * All operations use API routes - no server dependencies
 */
export class ClientCacheFactory {
  private static instance: IUnifiedImageCache | null = null;

  /**
   * Get or create client-side cache service instance
   * Uses singleton pattern for consistency
   * 
   * @returns Client-side cache service instance
   */
  static getInstance(): IUnifiedImageCache {
    if (!ClientCacheFactory.instance) {
      ClientCacheFactory.instance = new ClientImageCache();
    }
    return ClientCacheFactory.instance;
  }

  /**
   * Create a new client-side cache service instance
   * Useful when you need a fresh instance
   * 
   * @returns New client cache instance
   */
  static create(): IUnifiedImageCache {
    return new ClientImageCache();
  }

  /**
   * Reset the singleton instance (useful for testing)
   */
  static reset(): void {
    ClientCacheFactory.instance = null;
  }
}

/**
 * Get the shared client-side cache service instance
 * Convenience function
 */
export function getClientCache(): IUnifiedImageCache {
  return ClientCacheFactory.getInstance();
}

/**
 * Create a new client-side cache service instance
 * Convenience function
 */
export function createClientCache(): IUnifiedImageCache {
  return ClientCacheFactory.create();
}
