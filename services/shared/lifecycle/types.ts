/**
 * Lifecycle Type Definitions
 * 
 * @module services/shared/lifecycle/types
 */

/**
 * Service status
 */
export type ServiceStatus = 'uninitialized' | 'initializing' | 'ready' | 'error' | 'disposed';

/**
 * Disposable interface
 * Services that hold resources should implement this
 */
export interface IDisposable {
  /**
   * Dispose of resources
   * Called when service is no longer needed
   */
  dispose(): void | Promise<void>;
  
  /**
   * Check if disposed
   */
  readonly isDisposed: boolean;
}

/**
 * Initializable interface
 * Services that require async initialization should implement this
 */
export interface IInitializable {
  /**
   * Initialize the service
   */
  initialize(): Promise<void>;
  
  /**
   * Check if initialized
   */
  readonly isInitialized: boolean;
}

/**
 * Full service interface
 */
export interface IService extends Partial<IDisposable>, Partial<IInitializable> {
  /**
   * Service name for debugging
   */
  readonly name: string;
  
  /**
   * Current service status
   */
  readonly status: ServiceStatus;
}

/**
 * Service configuration
 */
export interface ServiceConfig {
  /**
   * Whether to auto-initialize on first access
   */
  autoInitialize?: boolean;
  
  /**
   * Whether to keep as singleton
   */
  singleton?: boolean;
  
  /**
   * Timeout for initialization (ms)
   */
  initTimeout?: number;
  
  /**
   * Dependencies (other service names)
   */
  dependencies?: string[];
}
