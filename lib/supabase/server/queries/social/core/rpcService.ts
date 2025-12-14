/**
 * RPC Service
 *
 * Unified service for executing database RPC functions.
 * Consolidates all increment/decrement operations following DRY principles.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import type { IRPCService, RPCOperationConfig, ObservabilityContext } from './interfaces';
import { withObservability } from './observability';

/**
 * RPC Service Implementation
 *
 * Handles all RPC operations for count increments/decrements.
 * Provides a single source of truth for RPC execution.
 */
export class RPCService implements IRPCService {
  constructor(private context: ObservabilityContext) {}

  getContext(): ObservabilityContext {
    return this.context;
  }

  /**
   * Execute increment RPC operation
   */
  async increment(config: RPCOperationConfig, resourceId: string): Promise<void> {
    return withObservability(
      this.context,
      `rpc.increment.${config.functionName}`,
      async () => {
        const supabase = await createClient();
        const paramName = config.resourceType === 'story' 
          ? 'story_id_param' 
          : 'user_id_param';

        // Type assertion needed because Supabase RPC typing is strict
        const { error } = await (supabase.rpc as any)(config.functionName, {
          [paramName]: resourceId,
        });

        if (error) {
          throw handleDatabaseError(error);
        }
      }
    );
  }

  /**
   * Execute decrement RPC operation
   */
  async decrement(config: RPCOperationConfig, resourceId: string): Promise<void> {
    return withObservability(
      this.context,
      `rpc.decrement.${config.functionName}`,
      async () => {
        const supabase = await createClient();
        const paramName = config.resourceType === 'story' 
          ? 'story_id_param' 
          : 'user_id_param';

        // Type assertion needed because Supabase RPC typing is strict
        const { error } = await (supabase.rpc as any)(config.functionName, {
          [paramName]: resourceId,
        });

        if (error) {
          throw handleDatabaseError(error);
        }
      }
    );
  }
}

/**
 * Factory function to create RPC service with observability
 */
export function createRPCService(
  context: ObservabilityContext
): RPCService {
  return new RPCService(context);
}
