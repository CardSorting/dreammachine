/**
 * Shared Generation State Hook Utilities
 * Common state management logic for video generation hooks
 * Reduces duplication between useVeoVideoGeneration and useVeoBatchGeneration
 */

import { useState, useTransition } from 'react';
import { safeGetErrorMessage } from '@/services/veo/utils/errorHandler';
import type { GenerationResult, BatchGenerationResult } from '@/services/veo/orchestration/types';

/**
 * Single video generation state
 */
export type VideoGenerationState =
  | { status: 'idle' }
  | { status: 'generating'; progress: number }
  | { status: 'success'; videoUrl: string; operationName?: string }
  | { status: 'error'; error: string };

/**
 * Batch generation state
 */
export type BatchGenerationState =
  | { status: 'idle' }
  | { status: 'generating'; completed: number; total: number }
  | { status: 'success'; result: BatchGenerationResult }
  | { status: 'error'; error: string };

/**
 * Options for generation state management
 */
export interface UseGenerationStateOptions {
  onSuccess?: (result: GenerationResult) => void;
  onError?: (error: string) => void;
}

/**
 * Options for batch generation state management
 */
export interface UseBatchGenerationStateOptions {
  onComplete?: (result: BatchGenerationResult) => void;
  onError?: (error: string) => void;
  onProgress?: (completed: number, total: number) => void;
}

/**
 * Hook return type for single generation
 */
export interface UseGenerationStateReturn {
  state: VideoGenerationState;
  isGenerating: boolean;
  progress: number;
  videoUrl: string | null;
  error: string | null;
  operationName: string | null;
  setGenerating: () => void;
  setSuccess: (videoUrl: string, operationName?: string) => void;
  setError: (error: unknown) => void;
  reset: () => void;
}

/**
 * Hook return type for batch generation
 */
export interface UseBatchGenerationStateReturn {
  state: BatchGenerationState;
  isGenerating: boolean;
  progress: number;
  setGenerating: (total: number) => void;
  updateProgress: (completed: number, total: number) => void;
  setSuccess: (result: BatchGenerationResult) => void;
  setError: (error: unknown) => void;
  reset: () => void;
}

/**
 * Shared state management for single video generation
 */
export function useGenerationState(
  options: UseGenerationStateOptions = {}
): UseGenerationStateReturn {
  const [state, setState] = useState<VideoGenerationState>({ status: 'idle' });
  const [isPending, startTransition] = useTransition();

  const setGenerating = () => {
    startTransition(() => {
      setState({ status: 'generating', progress: 0 });
    });
  };

  const setSuccess = (videoUrl: string, operationName?: string) => {
    startTransition(() => {
      setState({
        status: 'success',
        videoUrl,
        operationName,
      });
      if (options.onSuccess) {
        options.onSuccess({
          success: true,
          videoUrl,
          operationName,
        });
      }
    });
  };

  const setError = (error: unknown) => {
    const errorMessage = safeGetErrorMessage(error);
    startTransition(() => {
      setState({ status: 'error', error: errorMessage });
      if (options.onError) {
        options.onError(errorMessage);
      }
    });
  };

  const reset = () => {
    startTransition(() => {
      setState({ status: 'idle' });
    });
  };

  // Computed values
  const isGenerating = state.status === 'generating' || isPending;
  const progress = state.status === 'generating' ? state.progress : state.status === 'success' ? 100 : 0;
  const videoUrl = state.status === 'success' ? state.videoUrl : null;
  const error = state.status === 'error' ? state.error : null;
  const operationName = state.status === 'success' ? state.operationName || null : null;

  return {
    state,
    isGenerating,
    progress,
    videoUrl,
    error,
    operationName,
    setGenerating,
    setSuccess,
    setError,
    reset,
  };
}

/**
 * Shared state management for batch video generation
 */
export function useBatchGenerationState(
  options: UseBatchGenerationStateOptions = {}
): UseBatchGenerationStateReturn {
  const [state, setState] = useState<BatchGenerationState>({ status: 'idle' });
  const [isPending, startTransition] = useTransition();

  const setGenerating = (total: number) => {
    startTransition(() => {
      setState({ status: 'generating', completed: 0, total });
    });
  };

  const updateProgress = (completed: number, total: number) => {
    startTransition(() => {
      setState({ status: 'generating', completed, total });
      if (options.onProgress) {
        options.onProgress(completed, total);
      }
    });
  };

  const setSuccess = (result: BatchGenerationResult) => {
    startTransition(() => {
      setState({ status: 'success', result });
      if (options.onComplete) {
        options.onComplete(result);
      }
    });
  };

  const setError = (error: unknown) => {
    const errorMessage = safeGetErrorMessage(error);
    startTransition(() => {
      setState({ status: 'error', error: errorMessage });
      if (options.onError) {
        options.onError(errorMessage);
      }
    });
  };

  const reset = () => {
    startTransition(() => {
      setState({ status: 'idle' });
    });
  };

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
    state,
    isGenerating,
    progress,
    setGenerating,
    updateProgress,
    setSuccess,
    setError,
    reset,
  };
}
