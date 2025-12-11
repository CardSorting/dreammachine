/**
 * Unified Resource Manager
 * Manages lifecycle of resources (frames, encoders, services) with automatic cleanup
 * Merged from both video-export and veo/client implementations with best features
 */

/**
 * Resource manager interface
 */
export interface IResourceManager {
  /**
   * Register a resource for cleanup
   * @param resource - Resource with dispose or close method
   * @returns The registered resource (for chaining)
   */
  register<T extends { dispose?: () => void; close?: () => void }>(resource: T): T;

  /**
   * Dispose all registered resources
   */
  dispose(): void;

  /**
   * Clear all registered resources without disposing
   */
  clear(): void;

  /**
   * Get the number of registered resources
   */
  getResourceCount(): number;
}

/**
 * Unified resource manager implementation
 * Combines best features from both implementations:
 * - Returns resource from register (for chaining) - from video-export
 * - Disposes in reverse order (LIFO) - from veo/client (better for dependencies)
 */
export class ResourceManager implements IResourceManager {
  private resources: Array<{ dispose?: () => void; close?: () => void }> = [];

  /**
   * Register a resource for cleanup
   * @param resource - Resource with dispose or close method
   * @returns The registered resource (for chaining)
   */
  register<T extends { dispose?: () => void; close?: () => void }>(resource: T): T {
    this.resources.push(resource);
    return resource;
  }

  /**
   * Dispose all registered resources in reverse order (LIFO)
   * This ensures dependencies are cleaned up before their dependents
   */
  dispose(): void {
    // Dispose in reverse order (LIFO) to handle dependencies
    for (let i = this.resources.length - 1; i >= 0; i--) {
      const resource = this.resources[i];
      try {
        if (resource.dispose) {
          resource.dispose();
        } else if (resource.close) {
          resource.close();
        }
      } catch (error) {
        console.warn('Error disposing resource:', error);
      }
    }
    this.resources = [];
  }

  /**
   * Clear all registered resources without disposing
   * Use with caution - resources won't be cleaned up
   */
  clear(): void {
    this.resources = [];
  }

  /**
   * Get the number of registered resources
   */
  getResourceCount(): number {
    return this.resources.length;
  }
}
