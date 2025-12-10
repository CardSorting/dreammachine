/**
 * React hook for batch Veo video generation
 * Optimized for story-wide transition generation with progress tracking
 */

import { useState, useCallback, useMemo, useTransition } from 'react';
import { getVideoGenerationOrchestrator } from '@/services/veo/orchestration/videoGenerationOrchestrator';
import { getStaticVideoOrchestrator } from '@/services/veo/orchestration/staticOrchestrator';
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
 */
export function useVeoBatchGeneration(options: UseVeoBatchGenerationOptions = {}) {
  const [state, setState] = useState<BatchGenerationState>({ status: 'idle' });
  const [isPending, startTransition] = useTransition();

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
      startTransition(() => {
        setState({ status: 'generating', completed: 0, total: requests.length });
      });

      try {
        const orchestrator = getVideoGenerationOrchestrator();
        
        const result = await orchestrator.generateBatch(requests, userId, {
          concurrency: memoizedOptions.concurrency,
          continueOnError: memoizedOptions.continueOnError,
          onProgress: (completed, total) => {
            startTransition(() => {
              setState({ status: 'generating', completed, total });
            });
            if (memoizedOptions.onProgress) {
              memoizedOptions.onProgress(completed, total);
            }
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

        startTransition(() => {
          setState({ status: 'success', result });
          if (memoizedOptions.onComplete) {
            memoizedOptions.onComplete(result);
          }
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        startTransition(() => {
          setState({ status: 'error', error: errorMessage });
          if (memoizedOptions.onError) {
            memoizedOptions.onError(errorMessage);
          }
        });
      }
    },
    [memoizedOptions, startTransition]
  );

  /**
   * Generate transitions for a story
   */
  const generateTransitionsForStory = useCallback(
    async (story: Story, userId: string, orchestrationOptions?: StaticOrchestrationOptions) => {
      startTransition(() => {
        setState({ status: 'generating', completed: 0, total: story.pages.length });
      });

      try {
        const staticOrchestrator = getStaticVideoOrchestrator();
        
        const result = await staticOrchestrator.generateTransitionsForStory(
          story,
          userId,
          {
            ...orchestrationOptions,
            onProgress: (completed, total) => {
              startTransition(() => {
                setState({ status: 'generating', completed, total });
              });
              if (memoizedOptions.onProgress) {
                memoizedOptions.onProgress(completed, total);
              }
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

        // Convert to BatchGenerationResult format
        const batchResult: BatchGenerationResult = {
          results: result.results.map(r => r.result),
          total: result.total,
          successful: result.successful,
          failed: result.failed,
          cached: 0, // Static orchestrator doesn't track cache hits separately
        };

        startTransition(() => {
          setState({ status: 'success', result: batchResult });
          if (memoizedOptions.onComplete) {
            memoizedOptions.onComplete(batchResult);
          }
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        startTransition(() => {
          setState({ status: 'error', error: errorMessage });
          if (memoizedOptions.onError) {
            memoizedOptions.onError(errorMessage);
          }
        });
      }
    },
    [memoizedOptions, startTransition]
  );

  const reset = useCallback(() => {
    startTransition(() => {
      setState({ status: 'idle' });
    });
  }, [startTransition]);

  // Computed values
  const isGenerating = state.status === 'generating' || isPending;
  const progress = state.status === 'generating'
    ? state.total > 0
      ? (state.completed / state.total) * 100
      : 0
    : state.status === 'success'
    ? 100
    : 0;

  return {
    // Modern discriminated union state
    state,
    // Computed properties
    isGenerating,
    progress,
    // Methods
    generateBatch,
    generateTransitionsForStory,
    reset,
  };
}
