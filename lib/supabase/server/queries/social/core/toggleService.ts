/**
 * Toggle Service
 *
 * Generic service for toggle operations (follow, bookmark, like).
 * Eliminates duplicate code by providing a reusable pattern.
 */

import type { IToggleService, IToggleRepository, ObservabilityContext } from './interfaces';
import { withObservability } from './observability';

/**
 * Generic Toggle Service Implementation
 *
 * Handles toggle operations for any relationship type.
 * Follows the same pattern: check existence, create or delete, update counts.
 */
export class ToggleService<TId = string> implements IToggleService {
  constructor(
    private repository: IToggleRepository<TId>,
    private context: ObservabilityContext,
    private countOperations?: {
      increment: (resourceId: string) => Promise<void>;
      decrement: (resourceId: string) => Promise<void>;
      getResourceId: (conditions: Record<string, unknown>) => string;
    }
  ) {}

  getContext(): ObservabilityContext {
    return this.context;
  }

  /**
   * Toggle relationship state
   */
  async toggle(conditions: Record<string, unknown>): Promise<boolean> {
    return withObservability(
      this.context,
      'toggle.relationship',
      async () => {
        const result = await this.repository.checkExists(conditions);

        if (result.exists && result.id) {
          // Delete relationship
          await this.repository.delete(result.id as TId);

          // Decrement counts if configured
          if (this.countOperations) {
            const resourceId = this.countOperations.getResourceId(conditions);
            await this.countOperations.decrement(resourceId);
          }

          return false;
        } else {
          // Create relationship
          await this.repository.create(conditions);

          // Increment counts if configured
          if (this.countOperations) {
            const resourceId = this.countOperations.getResourceId(conditions);
            await this.countOperations.increment(resourceId);
          }

          return true;
        }
      }
    );
  }

  /**
   * Check if relationship exists
   */
  async exists(conditions: Record<string, unknown>): Promise<boolean> {
    return withObservability(
      this.context,
      'check.relationship.exists',
      async () => {
        const result = await this.repository.checkExists(conditions);
        return result.exists;
      }
    );
  }
}

/**
 * Factory function to create toggle service with observability
 */
export function createToggleService<TId = string>(
  repository: IToggleRepository<TId>,
  context: ObservabilityContext,
  countOperations?: {
    increment: (resourceId: string) => Promise<void>;
    decrement: (resourceId: string) => Promise<void>;
    getResourceId: (conditions: Record<string, unknown>) => string;
  }
): ToggleService<TId> {
  return new ToggleService(repository, context, countOperations);
}
