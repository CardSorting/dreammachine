/**
 * Generation Coordinator
 * Unified entry point for all video generation operations
 * Coordinates between orchestrators and prevents collisions
 */

import { getVideoGenerationOrchestrator } from '../orchestration/videoGenerationOrchestrator';
import { getStaticVideoOrchestrator } from '../orchestration/staticOrchestrator';
import { getGenerationLockManager } from './generationLockManager';
import { getGenerationStateManager } from './generationStateManager';
import { createVideoCoordinationService } from '../../video-coordination';
import { validateGenerationRequestOrThrow } from '../utils/validationService';
import { handleGenerationError, logGenerationError } from '../utils/errorHandler';
import { generateCacheKey } from '@/lib/veo/utils/generationKeyUtils';
import { generateOperationKey } from '@/lib/veo/utils/generationKeyUtils';
import type { Story } from '@/types';
import type {
  GenerationRequest,
  GenerationResult,
  BatchGenerationResult,
  BatchGenerationOptions,
  StaticOrchestrationOptions,
} from '../orchestration/types';

/**
 * Single video generation result with coordination metadata
 */
export interface CoordinatedGenerationResult extends GenerationResult {
  lockId?: string;
  conflictResolved?: boolean;
}

/**
 * Batch generation result with coordination metadata
 */
export interface CoordinatedBatchResult extends BatchGenerationResult {
  lockId?: string;
  conflictsDetected?: number;
  error?: string;
}

/**
 * Generation coordinator
 * Single entry point for all video generation with collision prevention
 */
export class GenerationCoordinator {
  private orchestrator = getVideoGenerationOrchestrator();
  private staticOrchestrator = getStaticVideoOrchestrator();
  private lockManager = getGenerationLockManager();
  private stateManager = getGenerationStateManager();
  private coordination = createVideoCoordinationService();
  private cache = this.coordination.getVideoCache();

  /**
   * Generate a single video with collision prevention
   */
  async generateVideo(
    request: GenerationRequest,
    userId: string
  ): Promise<CoordinatedGenerationResult> {
    // Validate request
    validateGenerationRequestOrThrow(request);

    // Check cache first
    const cacheKey = generateCacheKey(request);
    const cached = this.cache.get(cacheKey);
    if (cached && cached.videoUrl) {
      return {
        success: true,
        videoUrl: cached.videoUrl,
        videoUri: cached.videoUri,
        cacheHit: true,
      };
    }

    // Check for conflicts
    const conflict = this.stateManager.checkConflict(request);
    if (conflict.hasConflict && conflict.conflictingOperation) {
      // Conflict detected - wait for existing operation or return error
      logGenerationError(
        new Error('Operation conflict detected'),
        { request, userId, operation: 'generateVideo' }
      );
      return {
        success: false,
        error: 'Another operation is already in progress for this page',
        conflictResolved: false,
      };
    }

    // Acquire page lock if applicable
    let lockId: string | undefined;
    if (request.storyId && request.pageNumber !== undefined) {
      const lockResult = await this.lockManager.acquirePageLock(
        request.storyId,
        request.pageNumber,
        userId
      );

      if (!lockResult.acquired) {
        return {
          success: false,
          error: 'Page is locked by another operation',
          conflictResolved: false,
        };
      }

      lockId = lockResult.lockId;
    }

    try {
      // Register operation in state manager
      const operationKey = generateOperationKey(request.storyId, request.pageNumber);
      this.stateManager.registerOperation(
        operationKey,
        request,
        '',
        false
      );

      // Generate video
      const result = await this.orchestrator.generateVideo(request, userId);

      // Update state manager
      this.stateManager.updateOperation(operationKey, {
        status: result.success ? 'completed' : 'failed',
        result: result.success ? result : undefined,
        error: result.success ? undefined : result.error,
      });

      return {
        ...result,
        lockId,
      };
    } catch (error) {
      logGenerationError(error, { request, userId, operation: 'generateVideo' });
      return {
        ...handleGenerationError(error, request),
        lockId,
      };
    } finally {
      // Release lock
      if (lockId) {
        this.lockManager.releaseLock(lockId);
      }
    }
  }

  /**
   * Generate videos in batch with coordination
   */
  async generateBatch(
    requests: GenerationRequest[],
    userId: string,
    options: BatchGenerationOptions = {}
  ): Promise<CoordinatedBatchResult> {
    // Validate all requests
    for (const request of requests) {
      validateGenerationRequestOrThrow(request);
    }

    // Check cache for all requests
    const cachedResults: GenerationResult[] = [];
    const uncachedRequests: GenerationRequest[] = [];

    for (const request of requests) {
      const cacheKey = generateCacheKey(request);
      const cached = this.cache.get(cacheKey);
      if (cached && cached.videoUrl) {
        cachedResults.push({
          success: true,
          videoUrl: cached.videoUrl,
          videoUri: cached.videoUri,
          cacheHit: true,
        });
      } else {
        uncachedRequests.push(request);
      }
    }

    // If all requests are cached, return immediately
    if (uncachedRequests.length === 0) {
      return {
        results: cachedResults,
        total: cachedResults.length,
        successful: cachedResults.length,
        failed: 0,
        cached: cachedResults.length,
      };
    }

    // Generate uncached requests
    const batchResult = await this.orchestrator.generateBatch(
      uncachedRequests,
      userId,
      options
    );

    // Combine cached and generated results
    const allResults = [...cachedResults, ...batchResult.results];

    return {
      results: allResults,
      total: allResults.length,
      successful: allResults.filter(r => r.success && r.videoUrl).length,
      failed: allResults.filter(r => !r.success).length,
      cached: cachedResults.length,
    };
  }

  /**
   * Generate transitions for a story with story-level lock
   */
  async generateTransitionsForStory(
    story: Story,
    userId: string,
    options: StaticOrchestrationOptions = {}
  ): Promise<CoordinatedBatchResult> {
    // Validate story has an ID
    if (!story.id) {
      return {
        results: [],
        total: 0,
        successful: 0,
        failed: 0,
        cached: 0,
        error: 'Story ID is required',
      };
    }

    // Acquire story-level lock
    const lockResult = await this.lockManager.acquireStoryLock(
      story.id,
      userId
    );

    if (!lockResult.acquired) {
      return {
        results: [],
        total: 0,
        successful: 0,
        failed: 0,
        cached: 0,
        error: 'Story is locked by another operation',
        conflictsDetected: 1,
      };
    }

    try {
      // Check if batch is already in progress
      if (this.stateManager.hasInFlightBatch(story.id)) {
        logGenerationError(
          new Error('Batch operation already in progress for story'),
          { userId, storyId: story.id, operation: 'generateTransitionsForStory' }
        );
        return {
          results: [],
          total: 0,
          successful: 0,
          failed: 0,
          cached: 0,
          error: 'Batch operation already in progress',
          conflictsDetected: 1,
        };
      }

      // Generate transitions
      const result = await this.staticOrchestrator.generateTransitionsForStory(
        story,
        userId,
        options
      );

      // Convert to batch result format
      const batchResult: BatchGenerationResult = {
        results: result.results.map(r => r.result),
        total: result.total,
        successful: result.successful,
        failed: result.failed,
        cached: 0,
      };

      return {
        ...batchResult,
        lockId: lockResult.lockId,
      };
    } catch (error) {
      logGenerationError(error, {
        userId,
        storyId: story.id,
        operation: 'generateTransitionsForStory',
      });
      return {
        results: [],
        total: 0,
        successful: 0,
        failed: 0,
        cached: 0,
        error: error instanceof Error ? error.message : 'Unknown error',
        lockId: lockResult.lockId,
      };
    } finally {
      // Release lock
      if (lockResult.lockId) {
        this.lockManager.releaseLock(lockResult.lockId);
      }
    }
  }

  /**
   * Check if story has in-flight operations
   */
  hasInFlightOperations(storyId: string): boolean {
    return this.stateManager.hasInFlightOperations(storyId);
  }

  /**
   * Check if story is locked
   */
  isStoryLocked(storyId: string): boolean {
    return this.lockManager.isStoryLocked(storyId);
  }

  /**
   * Get operation status for a story
   */
  getStoryStatus(storyId: string): {
    hasInFlight: boolean;
    isLocked: boolean;
    operations: number;
  } {
    return {
      hasInFlight: this.stateManager.hasInFlightOperations(storyId),
      isLocked: this.lockManager.isStoryLocked(storyId),
      operations: this.stateManager.getStoryOperations(storyId).length,
    };
  }
}

/**
 * Singleton instance
 */
let coordinatorInstance: GenerationCoordinator | null = null;

/**
 * Get or create the generation coordinator instance
 */
export function getGenerationCoordinator(): GenerationCoordinator {
  if (!coordinatorInstance) {
    coordinatorInstance = new GenerationCoordinator();
  }
  return coordinatorInstance;
}

/**
 * Reset coordinator instance (useful for testing)
 */
export function resetGenerationCoordinator(): void {
  coordinatorInstance = null;
}
