/**
 * Resource Manager
 * Centralized resource lifecycle management with RAII pattern
 */

import { IResourceManager } from '../core/interfaces';

/**
 * Resource manager implementation
 * Tracks and disposes all resources automatically
 */
export class ResourceManager implements IResourceManager {
  private resources: Array<{ dispose?: () => void; close?: () => void }> = [];

  /**
   * Register a resource for cleanup
   */
  register<T extends { dispose?: () => void; close?: () => void }>(resource: T): T {
    this.resources.push(resource);
    return resource;
  }

  /**
   * Dispose all registered resources
   */
  dispose(): void {
    for (const resource of this.resources) {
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
   * Get count of registered resources
   */
  getResourceCount(): number {
    return this.resources.length;
  }

  /**
   * Clear all resources without disposing (use with caution)
   */
  clear(): void {
    this.resources = [];
  }
}
