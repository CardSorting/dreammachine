/**
 * React hook for batch Veo video generation
 * Optimized for story-wide transition generation with progress tracking
 * Refactored to use shared utilities and generation coordinator
 */

import { useCallback, useMemo } from 'react';
import { getGenerationCoordinator } from '@/services/veo/services/generationCoordinator';
import { convertPageResultsToBatchResult } from '@/services/veo/utils/resultMapper';
import { useBatchGenerationState } from './shared/useGenerationState';
import type { Story } from '@/types';
import type { GenerationRequest, BatchGenerationResult } from '@/services/veo/orchestration/types';
import type { StaticOrchestrationOptions } from '@/services/veo/orchestration/types';
import type { VeoVideoConfig } from '@/services/veo/types';

export interface UseVeoBatchGenerationOptions {
  storyId?: string;
  onProgress?: (completed: number, total: number) => void;
  onItemProgress?: (index: number, result: { success: boolean; videoUrl?: string; error?: string }) => void;
  onComplete?: (result: BatchGenerationResult) => void;
  onError?: (error: string) => void;
  concurrency?: number;
  continueOnError?: boolean;
}

export type BatchGenerationState =
  | { status: 'idle' }
  | { status: 'generating'; completed: number; total: number }
  | { status: 'success'; result: BatchGenerationResult }
  | { status: 'error'; error: string };

/**
 * Hook for batch video generation
 * Supports story-wide transition generation with collision-aware state management
 * Refactored to use shared utilities and generation coordinator
 */
export function useVeoBatchGeneration(options: UseVeoBatchGenerationOptions = {}) {
  // Use shared batch generation state management
  const batchState = useBatchGenerationState({
    onComplete: options.onComplete,
    onError: options.onError,
    onProgress: options.onProgress,
  });

  const memoizedOptions = useMemo(() => options, [
    options.storyId,
    options.onProgress,
    options.onItemProgress,
    options.onComplete,
    options.onError,
    options.concurrency,
    options.continueOnError,
  ]);

  /**
   * Generate videos in batch
   */
  const generateBatch = useCallback(
    async (requests: GenerationRequest[], userId: string) => {
      batchState.setGenerating(requests.length);

      try {
        const coordinator = getGenerationCoordinator();
        
        const result = await coordinator.generateBatch(requests, userId, {
          concurrency: memoizedOptions.concurrency,
          continueOnError: memoizedOptions.continueOnError,
          onProgress: (completed, total) => {
            batchState.updateProgress(completed, total);
          },
          onItemProgress: (index, itemResult) => {
            if (memoizedOptions.onItemProgress) {
              memoizedOptions.onItemProgress(index, {
                success: itemResult.success,
                videoUrl: itemResult.videoUrl,
                error: itemResult.error,
              });
            }
          },
        });

        batchState.setSuccess(result);
      } catch (error) {
        batchState.setError(error);
      }
    },
    [memoizedOptions, batchState]
  );

  /**
   * Generate transitions for a story
   * Uses generation coordinator for collision prevention
   */
  const generateTransitionsForStory = useCallback(
    async (story: Story, userId: string, orchestrationOptions?: StaticOrchestrationOptions) => {
      batchState.setGenerating(story.pages.length);

      try {
        const coordinator = getGenerationCoordinator();
        
        const result = await coordinator.generateTransitionsForStory(
          story,
          userId,
          {
            ...orchestrationOptions,
            onProgress: (completed, total) => {
              batchState.updateProgress(completed, total);
            },
            onItemProgress: (index, itemResult) => {
              if (memoizedOptions.onItemProgress) {
                memoizedOptions.onItemProgress(index, {
                  success: itemResult.success,
                  videoUrl: itemResult.videoUrl,
                  error: itemResult.error,
                });
              }
            },
          }
        );

        batchState.setSuccess(result);
      } catch (error) {
        batchState.setError(error);
      }
    },
    [memoizedOptions, batchState]
  );

  return {
    // Modern discriminated union state
    state: batchState.state,
    // Computed properties
    isGenerating: batchState.isGenerating,
    progress: batchState.progress,
    // Methods
    generateBatch,
    generateTransitionsForStory,
    reset: batchState.reset,
  };
}
