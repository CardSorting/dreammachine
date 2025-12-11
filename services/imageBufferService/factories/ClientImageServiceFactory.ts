/**
 * Client Image Service Factory
 * Factory for creating client-side image generation services
 * Uses API routes for all operations
 * 
 * @module services/imageBufferService/factories/ClientImageServiceFactory
 */

import type { IClientImageService } from '../interfaces/IClientImageService';
import { ClientImageService } from '../client/ClientImageService';

/**
 * Factory for creating client-side image generation services
 * All operations use API routes - no server dependencies
 */
export class ClientImageServiceFactory {
  private static instance: IClientImageService | null = null;

  /**
   * Get or create client-side image service instance
   * Uses singleton pattern for consistency
   * 
   * @returns Client-side image service instance
   */
  static getInstance(): IClientImageService {
    if (!ClientImageServiceFactory.instance) {
      ClientImageServiceFactory.instance = new ClientImageService();
    }
    return ClientImageServiceFactory.instance;
  }

  /**
   * Create a new client-side image service instance
   * Useful when you need a fresh instance
   * 
   * @returns New client service instance
   */
  static create(): IClientImageService {
    return new ClientImageService();
  }

  /**
   * Reset the singleton instance (useful for testing)
   */
  static reset(): void {
    ClientImageServiceFactory.instance = null;
  }
}

/**
 * Get the shared client-side image service instance
 * Convenience function
 */
export function getClientImageService(): IClientImageService {
  return ClientImageServiceFactory.getInstance();
}

/**
 * Create a new client-side image service instance
 * Convenience function
 */
export function createClientImageService(): IClientImageService {
  return ClientImageServiceFactory.create();
}
