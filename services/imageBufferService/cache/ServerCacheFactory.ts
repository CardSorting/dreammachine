/**
 * Server Cache Factory
 * Factory for creating server-side cache services
 * Uses direct Redis and resource cache access
 * 
 * @module services/imageBufferService/cache/ServerCacheFactory
 * @server-only This file should NEVER be imported in client-side code
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Server cache factory can only be used on the server');
}

import type { IUnifiedImageCache } from '../interfaces/IUnifiedImageCache';

/**
 * Factory for creating server-side image cache services
 * All operations use direct Redis access - no HTTP
 */
export class ServerCacheFactory {
  private static instance: IUnifiedImageCache | null = null;

  /**
   * Get or create server-side cache service instance
   * Uses singleton pattern for consistency
   * Uses dynamic import to avoid bundling issues
   * 
   * @returns Server-side cache service instance
   */
  static async getInstance(): Promise<IUnifiedImageCache> {
    if (!ServerCacheFactory.instance) {
      // Dynamic import to ensure proper server-only bundling
      const { ServerImageCache } = await import('../server/ServerImageCache');
      ServerCacheFactory.instance = new ServerImageCache();
    }
    return ServerCacheFactory.instance;
  }

  /**
   * Create a new server-side cache service instance
   * Useful when you need a fresh instance
   * 
   * @returns New server cache instance
   */
  static async create(): Promise<IUnifiedImageCache> {
    const { ServerImageCache } = await import('../server/ServerImageCache');
    return new ServerImageCache();
  }

  /**
   * Reset the singleton instance (useful for testing)
   */
  static reset(): void {
    ServerCacheFactory.instance = null;
  }
}

/**
 * Get the shared server-side cache service instance
 * Convenience function
 * @server-only
 */
export async function getServerCache(): Promise<IUnifiedImageCache> {
  return await ServerCacheFactory.getInstance();
}

/**
 * Create a new server-side cache service instance
 * Convenience function
 * @server-only
 */
export async function createServerCache(): Promise<IUnifiedImageCache> {
  return await ServerCacheFactory.create();
}
