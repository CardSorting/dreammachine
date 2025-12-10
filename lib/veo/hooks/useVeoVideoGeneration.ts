/**
 * React hook for Veo video generation
 * Modern implementation using server actions with orchestrator
 * Uses React 18+ patterns for optimal performance
 */

import { useState, useCallback, useMemo, useTransition } from 'react';
import {
  generateVeoVideoAction,
  generateVeoVideoFromImageAction,
  generateVeoVideoWithReferencesAction,
  generateVeoTransitionAction,
  generateKeyMomentClipAction,
} from '@/app/actions/veo';
import type { VeoVideoConfig, VeoReferenceImage } from '@/services/veo/types';

export interface UseVeoVideoGenerationOptions {
  storyId?: string;
  pageNumber?: number;
  onSuccess?: (videoUrl: string) => void;
  onError?: (error: string) => void;
  returnOperationOnly?: boolean;
}

export type VeoVideoGenerationState = 
  | { status: 'idle' }
  | { status: 'generating'; progress: number }
  | { status: 'success'; videoUrl: string; operationName?: string }
  | { status: 'error'; error: string };

/**
 * Modern hook for Veo video generation
 * Uses discriminated unions for type-safe state management
 */
export function useVeoVideoGeneration(options: UseVeoVideoGenerationOptions = {}) {
  const [state, setState] = useState<VeoVideoGenerationState>({ status: 'idle' });
  const [isPending, startTransition] = useTransition();

  const memoizedOptions = useMemo(() => options, [
    options.storyId,
    options.pageNumber,
    options.onSuccess,
    options.onError,
    options.returnOperationOnly,
  ]);

  const generateFromPrompt = useCallback(
    async (prompt: string, config?: VeoVideoConfig) => {
      startTransition(() => {
        setState({ status: 'generating', progress: 0 });
      });

      try {
        const result = await generateVeoVideoAction(
          prompt,
          config,
          memoizedOptions.storyId,
          memoizedOptions.pageNumber,
          memoizedOptions.returnOperationOnly
        );

        startTransition(() => {
          if (result.success && result.videoUrl) {
            setState({
              status: 'success',
              videoUrl: result.videoUrl,
              operationName: result.operationName,
            });
            if (memoizedOptions.onSuccess) {
              memoizedOptions.onSuccess(result.videoUrl);
            }
          } else {
            const error = result.error || 'Unknown error occurred';
            setState({ status: 'error', error });
            if (memoizedOptions.onError) {
              memoizedOptions.onError(error);
            }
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

  const generateFromImage = useCallback(
    async (prompt: string, imageData: string, config?: VeoVideoConfig) => {
      startTransition(() => {
        setState({ status: 'generating', progress: 0 });
      });

      try {
        const result = await generateVeoVideoFromImageAction(
          prompt,
          imageData,
          config,
          memoizedOptions.storyId,
          memoizedOptions.pageNumber,
          memoizedOptions.returnOperationOnly
        );

        startTransition(() => {
          if (result.success && result.videoUrl) {
            setState({
              status: 'success',
              videoUrl: result.videoUrl,
              operationName: result.operationName,
            });
            if (memoizedOptions.onSuccess) {
              memoizedOptions.onSuccess(result.videoUrl);
            }
          } else {
            const error = result.error || 'Unknown error occurred';
            setState({ status: 'error', error });
            if (memoizedOptions.onError) {
              memoizedOptions.onError(error);
            }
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

  const generateWithReferences = useCallback(
    async (prompt: string, referenceImages: VeoReferenceImage[], config?: VeoVideoConfig) => {
      startTransition(() => {
        setState({ status: 'generating', progress: 0 });
      });

      try {
        const result = await generateVeoVideoWithReferencesAction(
          prompt,
          referenceImages,
          config,
          memoizedOptions.storyId,
          memoizedOptions.pageNumber
        );

        startTransition(() => {
          if (result.success && result.videoUrl) {
            setState({
              status: 'success',
              videoUrl: result.videoUrl,
              operationName: result.operationName,
            });
            if (memoizedOptions.onSuccess) {
              memoizedOptions.onSuccess(result.videoUrl);
            }
          } else {
            const error = result.error || 'Unknown error occurred';
            setState({ status: 'error', error });
            if (memoizedOptions.onError) {
              memoizedOptions.onError(error);
            }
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

  const generateTransition = useCallback(
    async (
      prompt: string,
      startImageData: string,
      endImageData?: string,
      config?: VeoVideoConfig
    ) => {
      startTransition(() => {
        setState({ status: 'generating', progress: 0 });
      });

      try {
        const result = await generateVeoTransitionAction(
          prompt,
          startImageData,
          endImageData,
          config,
          memoizedOptions.storyId,
          memoizedOptions.pageNumber
        );

        startTransition(() => {
          if (result.success && result.videoUrl) {
            setState({
              status: 'success',
              videoUrl: result.videoUrl,
              operationName: result.operationName,
            });
            if (memoizedOptions.onSuccess) {
              memoizedOptions.onSuccess(result.videoUrl);
            }
          } else {
            const error = result.error || 'Unknown error occurred';
            setState({ status: 'error', error });
            if (memoizedOptions.onError) {
              memoizedOptions.onError(error);
            }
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

  const generateKeyMoment = useCallback(
    async (prompt: string, imageData?: string, config?: VeoVideoConfig) => {
      startTransition(() => {
        setState({ status: 'generating', progress: 0 });
      });

      try {
        const result = await generateKeyMomentClipAction(
          prompt,
          imageData,
          config,
          memoizedOptions.storyId,
          memoizedOptions.pageNumber
        );

        startTransition(() => {
          if (result.success && result.videoUrl) {
            setState({
              status: 'success',
              videoUrl: result.videoUrl,
              operationName: result.operationName,
            });
            if (memoizedOptions.onSuccess) {
              memoizedOptions.onSuccess(result.videoUrl);
            }
          } else {
            const error = result.error || 'Unknown error occurred';
            setState({ status: 'error', error });
            if (memoizedOptions.onError) {
              memoizedOptions.onError(error);
            }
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

  // Computed values for backward compatibility
  const isGenerating = state.status === 'generating' || isPending;
  const progress = state.status === 'generating' ? state.progress : state.status === 'success' ? 100 : 0;
  const videoUrl = state.status === 'success' ? state.videoUrl : null;
  const error = state.status === 'error' ? state.error : null;
  const operationName = state.status === 'success' ? state.operationName || null : null;

  return {
    // Modern discriminated union state
    state,
    // Backward compatible properties
    isGenerating,
    progress,
    videoUrl,
    error,
    operationName,
    // Generation methods
    generateFromPrompt,
    generateFromImage,
    generateWithReferences,
    generateTransition,
    generateKeyMoment,
    reset,
  };
}
