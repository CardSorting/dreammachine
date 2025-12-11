/**
 * Server Image Service Factory
 * Factory for creating server-side image generation services
 * Uses direct Replicate API calls
 * 
 * @module services/imageBufferService/factories/ServerImageServiceFactory
 * @server-only This file should NEVER be imported in client-side code
 */

import 'server-only';

import type { IServerImageService } from '../interfaces/IServerImageService';

/**
 * Factory for creating server-side image generation services
 * All operations use direct API calls - no queue, no HTTP
 */
export class ServerImageServiceFactory {
  private static instance: IServerImageService | null = null;

  /**
   * Get or create server-side image service instance
   * Uses singleton pattern for consistency
   * Uses dynamic import to avoid bundling issues
   * 
   * @returns Server-side image service instance
   */
  static async getInstance(): Promise<IServerImageService> {
    if (!ServerImageServiceFactory.instance) {
      // Dynamic import to ensure proper server-only bundling
      const { ServerImageService } = await import('../server/ServerImageService');
      ServerImageServiceFactory.instance = new ServerImageService();
    }
    return ServerImageServiceFactory.instance;
  }

  /**
   * Create a new server-side image service instance
   * Useful when you need a fresh instance
   * 
   * @returns New server service instance
   */
  static async create(): Promise<IServerImageService> {
    const { ServerImageService } = await import('../server/ServerImageService');
    return new ServerImageService();
  }

  /**
   * Reset the singleton instance (useful for testing)
   */
  static reset(): void {
    ServerImageServiceFactory.instance = null;
  }
}

/**
 * Get the shared server-side image service instance
 * Convenience function
 * @server-only
 */
export async function getServerImageService(): Promise<IServerImageService> {
  return await ServerImageServiceFactory.getInstance();
}

/**
 * Create a new server-side image service instance
 * Convenience function
 * @server-only
 */
export async function createServerImageService(): Promise<IServerImageService> {
  return await ServerImageServiceFactory.create();
}
