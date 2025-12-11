/**
 * Image Service Factory
 * Unified factory that delegates to client or server factories
 * For client-side code, use ClientImageServiceFactory directly
 * For server-side code, use ServerImageServiceFactory directly
 * 
 * @module services/imageBufferService/factories/ImageServiceFactory
 * @deprecated Use ClientImageServiceFactory or ServerImageServiceFactory directly
 */

import { getClientImageService as getClientService } from './ClientImageServiceFactory';

/**
 * Get client-side image service
 * Delegates to ClientImageServiceFactory
 * 
 * @returns Client-side image service instance
 */
export function getClientImageService() {
  return getClientService();
}

// Re-export client factory for convenience
export { getClientImageService as getImageServiceForEnvironment } from './ClientImageServiceFactory';
export * from './ClientImageServiceFactory';
