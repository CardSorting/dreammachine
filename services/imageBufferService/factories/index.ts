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
export {
  ServerImageServiceFactory,
  getServerImageService,
  createServerImageService,
} from './ServerImageServiceFactory';
