/**
 * Generation State Manager
 * Tracks all in-flight operations across all orchestrators
 * Provides conflict detection and resolution
 */

import type { GenerationRequest, GenerationResult, GenerationStatus, OperationTracking } from '../orchestration/types';

/**
 * Story-level operation tracking
 */
interface StoryOperationState {
  storyId: string;
  operations: Map<string, OperationTracking>; // operationKey -> tracking
  batchOperations: Set<string>; // Set of operation keys that are part of batch
  startedAt: number;
  lastUpdated: number;
}

/**
 * Generation state manager
 * Tracks operations at story/page/user level for coordination
 */
export class GenerationStateManager {
  private storyStates = new Map<string, StoryOperationState>();
  private pageOperations = new Map<string, OperationTracking>(); // operationKey -> tracking
  private readonly cleanupInterval: number;
  private cleanupTimer?: NodeJS.Timeout;

  constructor(cleanupIntervalMs: number = 5 * 60 * 1000) {
    // Cleanup every 5 minutes
    this.cleanupInterval = cleanupIntervalMs;
    this.startCleanupTimer();
  }

  /**
   * Register a new operation
   */
  registerOperation(
    operationKey: string,
    request: GenerationRequest,
    operationName: string = '',
    isBatch: boolean = false
  ): void {
    const tracking: OperationTracking = {
      operationName,
      status: 'in-progress',
      request,
      startedAt: Date.now(),
    };

    // Store in page operations
    this.pageOperations.set(operationKey, tracking);

    // If has storyId, also track at story level
    if (request.storyId) {
      let storyState = this.storyStates.get(request.storyId);
      if (!storyState) {
        storyState = {
          storyId: request.storyId,
          operations: new Map(),
          batchOperations: new Set(),
          startedAt: Date.now(),
          lastUpdated: Date.now(),
        };
        this.storyStates.set(request.storyId, storyState);
      }

      storyState.operations.set(operationKey, tracking);
      if (isBatch) {
        storyState.batchOperations.add(operationKey);
      }
      storyState.lastUpdated = Date.now();
    }
  }

  /**
   * Update operation status
   */
  updateOperation(
    operationKey: string,
    updates: {
      status?: GenerationStatus;
      result?: GenerationResult;
      error?: string;
      operationName?: string;
    }
  ): void {
    const tracking = this.pageOperations.get(operationKey);
    if (!tracking) {
      return;
    }

    if (updates.status) {
      tracking.status = updates.status;
    }
    if (updates.result) {
      tracking.result = updates.result;
    }
    if (updates.error) {
      tracking.error = updates.error;
    }
    if (updates.operationName) {
      tracking.operationName = updates.operationName;
    }

    if (updates.status === 'completed' || updates.status === 'failed' || updates.status === 'cached') {
      tracking.completedAt = Date.now();
    }

    // Update story state if applicable
    if (tracking.request.storyId) {
      const storyState = this.storyStates.get(tracking.request.storyId);
      if (storyState) {
        const storyOp = storyState.operations.get(operationKey);
        if (storyOp) {
          Object.assign(storyOp, {
            status: tracking.status,
            result: tracking.result,
            error: tracking.error,
            operationName: tracking.operationName,
            completedAt: tracking.completedAt,
          });
        }
        storyState.lastUpdated = Date.now();
      }
    }
  }

  /**
   * Get operation tracking
   */
  getOperation(operationKey: string): OperationTracking | null {
    return this.pageOperations.get(operationKey) || null;
  }

  /**
   * Check if story has in-flight batch operation
   */
  hasInFlightBatch(storyId: string): boolean {
    const storyState = this.storyStates.get(storyId);
    if (!storyState) {
      return false;
    }

    for (const opKey of storyState.batchOperations) {
      const op = storyState.operations.get(opKey);
      if (op && (op.status === 'in-progress' || op.status === 'pending')) {
        return true;
      }
    }

    return false;
  }

  /**
   * Check if story has any in-flight operations
   */
  hasInFlightOperations(storyId: string): boolean {
    const storyState = this.storyStates.get(storyId);
    if (!storyState) {
      return false;
    }

    for (const op of storyState.operations.values()) {
      if (op.status === 'in-progress' || op.status === 'pending') {
        return true;
      }
    }

    return false;
  }

  /**
   * Get all in-flight operations for a story
   */
  getStoryOperations(storyId: string): OperationTracking[] {
    const storyState = this.storyStates.get(storyId);
    if (!storyState) {
      return [];
    }

    return Array.from(storyState.operations.values()).filter(
      op => op.status === 'in-progress' || op.status === 'pending'
    );
  }

  /**
   * Check for conflicts (concurrent operations on same page)
   */
  checkConflict(request: GenerationRequest): {
    hasConflict: boolean;
    conflictingOperation?: OperationTracking;
  } {
    if (!request.storyId || request.pageNumber === undefined) {
      return { hasConflict: false };
    }

    const operationKey = this.generateOperationKey(request.storyId, request.pageNumber);
    const existing = this.pageOperations.get(operationKey);

    if (existing && (existing.status === 'in-progress' || existing.status === 'pending')) {
      return {
        hasConflict: true,
        conflictingOperation: existing,
      };
    }

    return { hasConflict: false };
  }

  /**
   * Remove operation (cleanup)
   */
  removeOperation(operationKey: string): void {
    const tracking = this.pageOperations.get(operationKey);
    if (!tracking) {
      return;
    }

    this.pageOperations.delete(operationKey);

    if (tracking.request.storyId) {
      const storyState = this.storyStates.get(tracking.request.storyId);
      if (storyState) {
        storyState.operations.delete(operationKey);
        storyState.batchOperations.delete(operationKey);
        storyState.lastUpdated = Date.now();

        // Clean up story state if no operations
        if (storyState.operations.size === 0) {
          this.storyStates.delete(tracking.request.storyId);
        }
      }
    }
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalOperations: number;
    inFlightOperations: number;
    stories: number;
    storyStats: Array<{
      storyId: string;
      totalOperations: number;
      inFlightOperations: number;
      batchOperations: number;
    }>;
  } {
    const inFlight = Array.from(this.pageOperations.values()).filter(
      op => op.status === 'in-progress' || op.status === 'pending'
    ).length;

    const storyStats = Array.from(this.storyStates.entries()).map(([storyId, state]) => ({
      storyId,
      totalOperations: state.operations.size,
      inFlightOperations: Array.from(state.operations.values()).filter(
        op => op.status === 'in-progress' || op.status === 'pending'
      ).length,
      batchOperations: state.batchOperations.size,
    }));

    return {
      totalOperations: this.pageOperations.size,
      inFlightOperations: inFlight,
      stories: this.storyStates.size,
      storyStats,
    };
  }

  /**
   * Generate operation key
   */
  private generateOperationKey(storyId: string, pageNumber: number): string {
    return `op:${storyId}:${pageNumber}`;
  }

  /**
   * Cleanup stale operations
   */
  private cleanupStaleOperations(): void {
    const now = Date.now();
    const staleThreshold = 60 * 60 * 1000; // 1 hour

    const toRemove: string[] = [];

    for (const [key, tracking] of this.pageOperations.entries()) {
      const age = now - tracking.startedAt;
      const isStale = age > staleThreshold;

      // Also cleanup completed operations older than threshold
      if (isStale && (tracking.status === 'completed' || tracking.status === 'failed' || tracking.status === 'cached')) {
        toRemove.push(key);
      }
    }

    for (const key of toRemove) {
      this.removeOperation(key);
    }
  }

  /**
   * Start cleanup timer
   */
  private startCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanupStaleOperations();
    }, this.cleanupInterval);
  }

  /**
   * Stop cleanup timer
   */
  stopCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }

  /**
   * Clear all state (useful for testing)
   */
  clear(): void {
    this.pageOperations.clear();
    this.storyStates.clear();
  }
}

/**
 * Singleton instance
 */
let stateManagerInstance: GenerationStateManager | null = null;

/**
 * Get or create the state manager instance
 */
export function getGenerationStateManager(): GenerationStateManager {
  if (!stateManagerInstance) {
    const cleanupInterval = process.env.VEO_STATE_CLEANUP_INTERVAL_MS
      ? parseInt(process.env.VEO_STATE_CLEANUP_INTERVAL_MS, 10)
      : 5 * 60 * 1000; // 5 minutes default
    stateManagerInstance = new GenerationStateManager(cleanupInterval);
  }
  return stateManagerInstance;
}

/**
 * Reset state manager instance (useful for testing)
 */
export function resetGenerationStateManager(): void {
  if (stateManagerInstance) {
    stateManagerInstance.stopCleanupTimer();
    stateManagerInstance.clear();
  }
  stateManagerInstance = null;
}
