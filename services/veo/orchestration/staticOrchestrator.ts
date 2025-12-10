/**
 * Static Video Orchestrator
 * Specialized orchestrator for batch transition generation in static orchestration
 */

import { getVideoGenerationOrchestrator } from './videoGenerationOrchestrator';
import { createTransitionRequestsForStory } from '@/lib/veo/utils/transitionGenerationUtils';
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

    // Generate transitions in batch
    const batchResult = await this.orchestrator.generateBatch(
      requests,
      userId,
      {
        ...batchOptions,
        onItemProgress: (index, result) => {
          if (batchOptions.onItemProgress) {
            batchOptions.onItemProgress(index, result);
          }
        },
      }
    );

    // Map results back to page indices
    const pageResults: Array<{ pageIndex: number; result: GenerationResult }> = [];
    let pageIndex = 0;

    for (let i = 0; i < story.pages.length - 1; i++) {
      if (this.shouldGenerateTransition(story.pages[i], generateAllTransitions, skipExisting)) {
        const resultIndex = pageIndex < batchResult.results.length ? pageIndex : batchResult.results.length - 1;
        pageResults.push({
          pageIndex: i,
          result: batchResult.results[resultIndex] || {
            success: false,
            error: 'No result available',
          },
        });
        pageIndex++;
      }
    }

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

    // Generate transitions in batch
    const batchResult = await this.orchestrator.generateBatch(
      requests,
      userId,
      options
    );

    // Map results to page indices
    const results: Array<{ pageIndex: number; result: GenerationResult }> = [];
    for (let i = 0; i < pages.length - 1 && i < batchResult.results.length; i++) {
      results.push({
        pageIndex: i,
        result: batchResult.results[i],
      });
    }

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
    // This would typically query a database or cache
    // For now, return basic stats from orchestrator
    const deduplicator = require('./requestDeduplicator').getRequestDeduplicator();
    const stats = deduplicator.getStats();

    return {
      total: stats.inFlight,
      completed: 0, // Would need to track completed operations
      inProgress: stats.inFlight,
      failed: 0, // Would need to track failed operations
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
