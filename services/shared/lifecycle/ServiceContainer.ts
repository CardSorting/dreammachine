/**
 * Service Container
 * Dependency injection container with lifecycle management
 * 
 * @module services/shared/lifecycle/ServiceContainer
 */

import type { IService, ServiceStatus, ServiceConfig } from './types';
import { getObservability } from '../observability';

/**
 * Service factory function
 */
export type ServiceFactory<T> = () => T | Promise<T>;

/**
 * Service registration
 */
export interface ServiceRegistration<T = unknown> {
  name: string;
  factory: ServiceFactory<T>;
  config: ServiceConfig;
  instance?: T;
  status: ServiceStatus;
}

/**
 * Service Container
 * Manages service lifecycle and dependencies
 */
export class ServiceContainer {
  private readonly services = new Map<string, ServiceRegistration>();
  private readonly observability = getObservability();
  
  /**
   * Register a service
   */
  register<T>(
    name: string,
    factory: ServiceFactory<T>,
    config: ServiceConfig = {}
  ): this {
    if (this.services.has(name)) {
      this.observability.warn(`Service "${name}" already registered, overwriting`);
    }
    
    this.services.set(name, {
      name,
      factory,
      config: {
        autoInitialize: true,
        singleton: true,
        initTimeout: 30000,
        ...config,
      },
      status: 'uninitialized',
    });
    
    this.observability.debug(`Service registered: ${name}`);
    return this;
  }
  
  /**
   * Get a service instance
   */
  async get<T>(name: string): Promise<T> {
    const registration = this.services.get(name);
    
    if (!registration) {
      throw new Error(`Service "${name}" not registered`);
    }
    
    // Return cached instance for singletons
    if (registration.config.singleton && registration.instance) {
      return registration.instance as T;
    }
    
    // Check dependencies first
    if (registration.config.dependencies) {
      for (const dep of registration.config.dependencies) {
        await this.get(dep);
      }
    }
    
    // Create instance
    return this.createInstance<T>(registration);
  }
  
  /**
   * Get a service synchronously (must already be initialized)
   */
  getSync<T>(name: string): T {
    const registration = this.services.get(name);
    
    if (!registration) {
      throw new Error(`Service "${name}" not registered`);
    }
    
    if (!registration.instance) {
      throw new Error(`Service "${name}" not initialized. Use get() instead.`);
    }
    
    return registration.instance as T;
  }
  
  /**
   * Check if service is registered
   */
  has(name: string): boolean {
    return this.services.has(name);
  }
  
  /**
   * Get service status
   */
  getStatus(name: string): ServiceStatus | undefined {
    return this.services.get(name)?.status;
  }
  
  /**
   * Dispose a specific service
   */
  async dispose(name: string): Promise<void> {
    const registration = this.services.get(name);
    
    if (!registration || !registration.instance) {
      return;
    }
    
    const instance = registration.instance as any;
    
    if (typeof instance.dispose === 'function') {
      await instance.dispose();
    }
    
    registration.instance = undefined;
    registration.status = 'disposed';
    
    this.observability.debug(`Service disposed: ${name}`);
  }
  
  /**
   * Dispose all services
   */
  async disposeAll(): Promise<void> {
    const names = Array.from(this.services.keys());
    
    // Dispose in reverse order of registration (dependencies first)
    for (const name of names.reverse()) {
      await this.dispose(name);
    }
  }
  
  /**
   * Reset the container (for testing)
   */
  reset(): void {
    this.services.clear();
  }
  
  /**
   * Create a service instance
   */
  private async createInstance<T>(registration: ServiceRegistration): Promise<T> {
    const { name, factory, config } = registration;
    
    registration.status = 'initializing';
    this.observability.debug(`Service initializing: ${name}`);
    
    const startTime = Date.now();
    
    try {
      // Create instance with timeout
      const instancePromise = Promise.resolve(factory());
      
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(
          () => reject(new Error(`Service "${name}" initialization timed out`)),
          config.initTimeout || 30000
        );
      });
      
      const instance = await Promise.race([instancePromise, timeoutPromise]) as T;
      
      // Initialize if needed
      if (config.autoInitialize && typeof (instance as any).initialize === 'function') {
        await (instance as any).initialize();
      }
      
      // Cache for singletons
      if (config.singleton) {
        registration.instance = instance;
      }
      
      registration.status = 'ready';
      
      const duration = Date.now() - startTime;
      this.observability.info(`Service ready: ${name}`, { duration });
      this.observability.timing('service_initialization', duration, { service: name });
      
      return instance;
    } catch (error) {
      registration.status = 'error';
      this.observability.error(`Service initialization failed: ${name}`, error);
      throw error;
    }
  }
}

// Singleton instance
let containerInstance: ServiceContainer | null = null;

/**
 * Get global service container
 */
export function getServiceContainer(): ServiceContainer {
  if (!containerInstance) {
    containerInstance = new ServiceContainer();
  }
  return containerInstance;
}

/**
 * Reset service container (for testing)
 */
export function resetServiceContainer(): void {
  containerInstance?.disposeAll();
  containerInstance = null;
}
