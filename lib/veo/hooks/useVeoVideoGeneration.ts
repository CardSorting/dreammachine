/**
 * React hook for Veo video generation
 * Modern implementation using server actions with orchestrator
 * Uses React 18+ patterns for optimal performance
 * Refactored to use shared state management utilities
 */

import { useCallback, useMemo } from 'react';
import {
  generateVeoVideoAction,
  generateVeoVideoFromImageAction,
  generateVeoVideoWithReferencesAction,
  generateVeoTransitionAction,
  generateKeyMomentClipAction,
} from '@/app/actions/veo';
import { useGenerationState } from './shared/useGenerationState';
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
 * Refactored to use shared utilities for DRY principles
 */
export function useVeoVideoGeneration(options: UseVeoVideoGenerationOptions = {}) {
  // Use shared state management hook
  const generationState = useGenerationState({
    onSuccess: (result) => {
      if (result.videoUrl && options.onSuccess) {
        options.onSuccess(result.videoUrl);
      }
    },
    onError: options.onError,
  });

  const memoizedOptions = useMemo(() => options, [
    options.storyId,
    options.pageNumber,
    options.onSuccess,
    options.onError,
    options.returnOperationOnly,
  ]);

  const generateFromPrompt = useCallback(
    async (prompt: string, config?: VeoVideoConfig) => {
      generationState.setGenerating();

      try {
        const result = await generateVeoVideoAction(
          prompt,
          config,
          memoizedOptions.storyId,
          memoizedOptions.pageNumber,
          memoizedOptions.returnOperationOnly
        );

        if (result.success && result.videoUrl) {
          generationState.setSuccess(result.videoUrl, result.operationName);
        } else {
          generationState.setError(result.error || 'Unknown error occurred');
        }
      } catch (error) {
        generationState.setError(error);
      }
    },
    [memoizedOptions, generationState]
  );

  const generateFromImage = useCallback(
    async (prompt: string, imageData: string, config?: VeoVideoConfig) => {
      generationState.setGenerating();

      try {
        const result = await generateVeoVideoFromImageAction(
          prompt,
          imageData,
          config,
          memoizedOptions.storyId,
          memoizedOptions.pageNumber,
          memoizedOptions.returnOperationOnly
        );

        if (result.success && result.videoUrl) {
          generationState.setSuccess(result.videoUrl, result.operationName);
        } else {
          generationState.setError(result.error || 'Unknown error occurred');
        }
      } catch (error) {
        generationState.setError(error);
      }
    },
    [memoizedOptions, generationState]
  );

  const generateWithReferences = useCallback(
    async (prompt: string, referenceImages: VeoReferenceImage[], config?: VeoVideoConfig) => {
      generationState.setGenerating();

      try {
        const result = await generateVeoVideoWithReferencesAction(
          prompt,
          referenceImages,
          config,
          memoizedOptions.storyId,
          memoizedOptions.pageNumber
        );

        if (result.success && result.videoUrl) {
          generationState.setSuccess(result.videoUrl, result.operationName);
        } else {
          generationState.setError(result.error || 'Unknown error occurred');
        }
      } catch (error) {
        generationState.setError(error);
      }
    },
    [memoizedOptions, generationState]
  );

  const generateTransition = useCallback(
    async (
      prompt: string,
      startImageData: string,
      endImageData?: string,
      config?: VeoVideoConfig
    ) => {
      generationState.setGenerating();

      try {
        const result = await generateVeoTransitionAction(
          prompt,
          startImageData,
          endImageData,
          config,
          memoizedOptions.storyId,
          memoizedOptions.pageNumber
        );

        if (result.success && result.videoUrl) {
          generationState.setSuccess(result.videoUrl, result.operationName);
        } else {
          generationState.setError(result.error || 'Unknown error occurred');
        }
      } catch (error) {
        generationState.setError(error);
      }
    },
    [memoizedOptions, generationState]
  );

  const generateKeyMoment = useCallback(
    async (prompt: string, imageData?: string, config?: VeoVideoConfig) => {
      generationState.setGenerating();

      try {
        const result = await generateKeyMomentClipAction(
          prompt,
          imageData,
          config,
          memoizedOptions.storyId,
          memoizedOptions.pageNumber
        );

        if (result.success && result.videoUrl) {
          generationState.setSuccess(result.videoUrl, result.operationName);
        } else {
          generationState.setError(result.error || 'Unknown error occurred');
        }
      } catch (error) {
        generationState.setError(error);
      }
    },
    [memoizedOptions, generationState]
  );

  return {
    // Modern discriminated union state
    state: generationState.state,
    // Backward compatible properties
    isGenerating: generationState.isGenerating,
    progress: generationState.progress,
    videoUrl: generationState.videoUrl,
    error: generationState.error,
    operationName: generationState.operationName,
    // Generation methods
    generateFromPrompt,
    generateFromImage,
    generateWithReferences,
    generateTransition,
    generateKeyMoment,
    reset: generationState.reset,
  };
}
