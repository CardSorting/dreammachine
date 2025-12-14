/**
 * Unified Service Lifecycle Management
 * Industry-standard patterns for service initialization, cleanup, and dependency injection
 * 
 * @module services/shared/lifecycle
 */

// Core interfaces
// Note: IDisposable is exported from services/shared/memory for consistency
export type { IInitializable, IService, ServiceStatus } from './types';

// Service container
export {
  ServiceContainer,
  getServiceContainer,
  resetServiceContainer,
  type ServiceFactory,
  type ServiceRegistration,
} from './ServiceContainer';

// Lifecycle hooks
export {
  useService,
  useServiceStatus,
  ServiceProvider,
  type ServiceProviderProps,
} from './hooks';

// Utilities
export {
  withCleanup,
  createManagedService,
  createSingletonService,
} from './utils';
