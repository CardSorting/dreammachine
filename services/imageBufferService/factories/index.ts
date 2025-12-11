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

// Server factory exports (server-only)
export {
  ServerImageServiceFactory,
  getServerImageService,
  createServerImageService,
} from './ServerImageServiceFactory';
