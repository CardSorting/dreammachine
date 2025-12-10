/**
 * Static Video Orchestrator
 * Specialized orchestrator for batch transition generation in static orchestration
 */

import { getVideoGenerationOrchestrator } from './videoGenerationOrchestrator';
import { getGenerationStateManager } from '../services/generationStateManager';
import { createTransitionRequestsForStory } from '@/lib/veo/utils/transitionGenerationUtils';
import { mapBatchResultsToPages, mapBatchResultsToPageArray } from '../utils/resultMapper';
import { mergeProgressCallbacks } from '../utils/progressCoordinator';
import { generateOperationKey } from '@/lib/veo/utils/generationKeyUtils';
import type { Story, StoryPage } from '@/types';
import type {
  StaticOrchestrationOptions,
  GenerationResult,
  PageGenerationContext,
} from './types';
import type { VeoVideoConfig } from '../types';

/**
 * Static Video Orchestrator
 * Handles batch transition generation for stories
 */
export class StaticVideoOrchestrator {
  private orchestrator = getVideoGenerationOrchestrator();
  private stateManager = getGenerationStateManager();

  /**
   * Generate transitions for all story pages
   */
  async generateTransitionsForStory(
    story: Story,
    userId: string,
    options: StaticOrchestrationOptions = {}
  ): Promise<{
    results: Array<{ pageIndex: number; result: GenerationResult }>;
    total: number;
    successful: number;
    failed: number;
  }> {
    const {
      useInterpolation = false,
      generateAllTransitions = true,
      skipExisting = true,
      ...batchOptions
    } = options;

    // Filter pages that need transitions
    const pagesToProcess = this.filterPagesForTransitions(
      story.pages,
      generateAllTransitions,
      skipExisting
    );

    if (pagesToProcess.length === 0) {
      return {
        results: [],
        total: 0,
        successful: 0,
        failed: 0,
      };
    }

    // Create transition requests
    const requests = createTransitionRequestsForStory(pagesToProcess, {
      storyId: story.id,
      config: options.config,
      usePortrait: false, // Can be made configurable
    });

    // Register batch operations in state manager
    for (let i = 0; i < requests.length; i++) {
      const request = requests[i];
      const operationKey = generateOperationKey(request.storyId, request.pageNumber);
      this.stateManager.registerOperation(
        operationKey,
        request,
        '',
        true // isBatch
      );
    }

    // Merge progress callbacks to prevent duplication
    const mergedOptions = mergeProgressCallbacks(batchOptions);

    // Generate transitions in batch
    const batchResult = await this.orchestrator.generateBatch(
      requests,
      userId,
      mergedOptions
    );

    // Update state manager with results
    for (let i = 0; i < requests.length; i++) {
      const request = requests[i];
      const result = batchResult.results[i];
      if (result) {
        const operationKey = generateOperationKey(request.storyId, request.pageNumber);
        this.stateManager.updateOperation(operationKey, {
          status: result.success ? 'completed' : 'failed',
          result: result.success ? result : undefined,
          error: result.success ? undefined : result.error,
        });
      }
    }

    // Map results back to page indices using result mapper utility
    const pageResults = mapBatchResultsToPages(
      batchResult.results,
      story.pages,
      (page, index) => this.shouldGenerateTransition(page, generateAllTransitions, skipExisting)
    );

    return {
      results: pageResults,
      total: batchResult.total,
      successful: batchResult.successful,
      failed: batchResult.failed,
    };
  }

  /**
   * Generate transitions for specific pages
   */
  async generateTransitionsForPages(
    pages: StoryPage[],
    userId: string,
    options: StaticOrchestrationOptions = {}
  ): Promise<{
    results: Array<{ pageIndex: number; result: GenerationResult }>;
    total: number;
    successful: number;
    failed: number;
  }> {
    // Create transition requests
    const requests = createTransitionRequestsForStory(pages, {
      config: options.config,
      usePortrait: false,
    });

    // Register batch operations in state manager
    for (let i = 0; i < requests.length; i++) {
      const request = requests[i];
      const operationKey = generateOperationKey(request.storyId, request.pageNumber);
      this.stateManager.registerOperation(
        operationKey,
        request,
        '',
        true // isBatch
      );
    }

    // Merge progress callbacks
    const mergedOptions = mergeProgressCallbacks(options);

    // Generate transitions in batch
    const batchResult = await this.orchestrator.generateBatch(
      requests,
      userId,
      mergedOptions
    );

    // Update state manager with results
    for (let i = 0; i < requests.length; i++) {
      const request = requests[i];
      const result = batchResult.results[i];
      if (result) {
        const operationKey = generateOperationKey(request.storyId, request.pageNumber);
        this.stateManager.updateOperation(operationKey, {
          status: result.success ? 'completed' : 'failed',
          result: result.success ? result : undefined,
          error: result.success ? undefined : result.error,
        });
      }
    }

    // Map results to page indices using result mapper utility
    const results = mapBatchResultsToPageArray(batchResult.results, pages, pages.length - 1);

    return {
      results,
      total: batchResult.total,
      successful: batchResult.successful,
      failed: batchResult.failed,
    };
  }

  /**
   * Get generation status for a story
   */
  getGenerationStatus(storyId: string): {
    total: number;
    completed: number;
    inProgress: number;
    failed: number;
  } {
    const operations = this.stateManager.getStoryOperations(storyId);
    const inProgress = operations.filter(op => op.status === 'in-progress' || op.status === 'pending');
    const completed = operations.filter(op => op.status === 'completed' || op.status === 'cached');
    const failed = operations.filter(op => op.status === 'failed');

    return {
      total: operations.length,
      completed: completed.length,
      inProgress: inProgress.length,
      failed: failed.length,
    };
  }

  /**
   * Filter pages that need transitions
   */
  private filterPagesForTransitions(
    pages: StoryPage[],
    generateAll: boolean,
    skipExisting: boolean
  ): StoryPage[] {
    if (generateAll) {
      return pages;
    }

    // Filter based on skipExisting
    if (skipExisting) {
      return pages.filter(
        page => !page.videoUrl || page.videoGenerationStatus !== 'complete'
      );
    }

    return pages;
  }

  /**
   * Determine if transition should be generated for a page
   */
  private shouldGenerateTransition(
    page: StoryPage,
    generateAll: boolean,
    skipExisting: boolean
  ): boolean {
    if (!generateAll) {
      return false;
    }

    if (skipExisting && page.videoUrl && page.videoGenerationStatus === 'complete') {
      return false;
    }

    return true;
  }
}

/**
 * Singleton instance
 */
let staticOrchestratorInstance: StaticVideoOrchestrator | null = null;

/**
 * Get or create the static orchestrator instance
 */
export function getStaticVideoOrchestrator(): StaticVideoOrchestrator {
  if (!staticOrchestratorInstance) {
    staticOrchestratorInstance = new StaticVideoOrchestrator();
  }
  return staticOrchestratorInstance;
}

/**
 * Reset static orchestrator instance (useful for testing)
 */
export function resetStaticVideoOrchestrator(): void {
  staticOrchestratorInstance = null;
}
