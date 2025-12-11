/**
 * Resource Manager Interface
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
