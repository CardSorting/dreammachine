/**
 * Lifecycle Utilities
 * Helper functions for service lifecycle management
 * 
 * @module services/shared/lifecycle/utils
 */

import type { IDisposable, IService, ServiceStatus } from './types';
import { getServiceContainer, type ServiceFactory } from './ServiceContainer';

/**
 * Wrap a function with cleanup
 * Ensures cleanup is called even if the function throws
 */
export async function withCleanup<T>(
  fn: () => Promise<T>,
  cleanup: () => void | Promise<void>
): Promise<T> {
  try {
    return await fn();
  } finally {
    await cleanup();
  }
}

/**
 * Create a managed service with automatic lifecycle
 */
export function createManagedService<T extends object>(
  name: string,
  factory: () => T,
  options: {
    dispose?: (instance: T) => void | Promise<void>;
    initialize?: (instance: T) => void | Promise<void>;
  } = {}
): IService & T {
  let status: ServiceStatus = 'uninitialized';
  let isDisposed = false;
  let isInitialized = false;
  let instance: T | null = null;
  
  const service: IService = {
    name,
    
    get status() {
      return status;
    },
    
    get isDisposed() {
      return isDisposed;
    },
    
    get isInitialized() {
      return isInitialized;
    },
    
    async initialize() {
      if (isInitialized || isDisposed) return;
      
      status = 'initializing';
      
      try {
        instance = factory();
        
        if (options.initialize) {
          await options.initialize(instance);
        }
        
        isInitialized = true;
        status = 'ready';
      } catch (error) {
        status = 'error';
        throw error;
      }
    },
    
    async dispose() {
      if (isDisposed) return;
      
      if (instance && options.dispose) {
        await options.dispose(instance);
      }
      
      instance = null;
      isDisposed = true;
      status = 'disposed';
    },
  };
  
  // Proxy to forward property access to the underlying instance
  return new Proxy(service as IService & T, {
    get(target, prop) {
      // Service properties first
      if (prop in target) {
        return (target as any)[prop];
      }
      
      // Then instance properties
      if (instance && prop in instance) {
        const value = (instance as any)[prop];
        return typeof value === 'function' ? value.bind(instance) : value;
      }
      
      return undefined;
    },
  });
}

/**
 * Create a singleton service and register with container
 */
export function createSingletonService<T>(
  name: string,
  factory: ServiceFactory<T>,
  dependencies?: string[]
): void {
  const container = getServiceContainer();
  
  container.register(name, factory, {
    singleton: true,
    autoInitialize: true,
    dependencies,
  });
}

/**
 * Disposable mixin
 * Add disposal tracking to any class
 */
export function withDisposable<T extends object>(
  instance: T,
  dispose: () => void | Promise<void>
): T & IDisposable {
  let isDisposed = false;
  
  return new Proxy(instance as T & IDisposable, {
    get(target, prop) {
      if (prop === 'isDisposed') {
        return isDisposed;
      }
      
      if (prop === 'dispose') {
        return async () => {
          if (!isDisposed) {
            await dispose();
            isDisposed = true;
          }
        };
      }
      
      return (target as any)[prop];
    },
  });
}
