/**
 * Image Service Factories
 * Exports factories for creating environment-aware services
 * 
 * @module services/imageBufferService/factories
 */

export {
  ClientImageServiceFactory,
  getClientImageService,
  createClientImageService,
} from './ClientImageServiceFactory';

// Server factory exports (server-only, deprecated - use services/image-generation/server directly)
// Re-export from the actual location
export {
  ServerImageService,
  createServerImageService,
} from '../../image-generation/server/ServerImageService';

// Import for use in aliases
import { createServerImageService } from '../../image-generation/server/ServerImageService';

// Legacy aliases for backwards compatibility
export const getServerImageService = createServerImageService;
export const ServerImageServiceFactory = {
  getInstance: createServerImageService,
  create: createServerImageService,
};
