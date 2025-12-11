/**
 * Server Image Service Factory
 * Re-exports from unified service location
 * 
 * @deprecated This factory is deprecated. Use createServerImageService() from 
 * services/image-generation/server/ServerImageService directly.
 * 
 * @module services/imageBufferService/factories/ServerImageServiceFactory
 * @server-only This file should NEVER be imported in client-side code
 */

import 'server-only';

// Re-export from unified service location
export {
  ServerImageService,
  createServerImageService,
} from '../../image-generation/server/ServerImageService';

export type { IServerImageService } from '../../image-generation/server/interfaces';

/**
 * @deprecated Use createServerImageService() from services/image-generation/server/ServerImageService
 */
export class ServerImageServiceFactory {
  /**
   * @deprecated Use createServerImageService() from services/image-generation/server/ServerImageService
   */
  static async getInstance() {
    const { createServerImageService } = await import('../../image-generation/server/ServerImageService');
    return createServerImageService();
  }

  /**
   * @deprecated Use createServerImageService() from services/image-generation/server/ServerImageService
   */
  static async create() {
    const { createServerImageService } = await import('../../image-generation/server/ServerImageService');
    return createServerImageService();
  }

  static reset() {
    // No-op for backward compatibility
  }
}

/**
 * @deprecated Use createServerImageService() from services/image-generation/server/ServerImageService
 */
export async function getServerImageService() {
  const { createServerImageService } = await import('../../image-generation/server/ServerImageService');
  return createServerImageService();
}
