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

export {
  getClientImageService as getImageService,
} from './ImageServiceFactory';
