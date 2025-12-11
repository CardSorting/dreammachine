/**
 * Resource Manager
 * Manages lifecycle of resources (frames, encoders, services) with automatic cleanup
 */

import type { IResourceManager } from '../interfaces';

/**
 * Resource manager implementation
 */
export class ResourceManager implements IResourceManager {
  private resources: Array<{ dispose?: () => void; close?: () => void }> = [];

  /**
   * Register a resource for cleanup
   */
  register<T extends { dispose?: () => void; close?: () => void }>(
    resource: T
  ): void {
    this.resources.push(resource);
  }

  /**
   * Dispose all registered resources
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
