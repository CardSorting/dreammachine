/**
 * React hook for Veo video generation
 * Provides state management and async handling for video generation
 */

import { useState, useCallback } from 'react';
import { getVeoVideoClient } from '../client/veoVideoClient';
import type { VeoVideoConfig, VeoReferenceImage, VeoVideoExtensionConfig } from '@/services/veo/types';

export interface UseVeoVideoGenerationOptions {
  storyId?: string;
  pageNumber?: number;
  onSuccess?: (videoUrl: string) => void;
  onError?: (error: string) => void;
  returnOperationOnly?: boolean;
}

export interface VeoVideoGenerationState {
  isGenerating: boolean;
  progress: number;
  videoUrl: string | null;
  error: string | null;
  operationName: string | null;
}

export function useVeoVideoGeneration(options: UseVeoVideoGenerationOptions = {}) {
  const [state, setState] = useState<VeoVideoGenerationState>({
    isGenerating: false,
    progress: 0,
    videoUrl: null,
    error: null,
    operationName: null,
  });

  const client = getVeoVideoClient();

  const generateFromPrompt = useCallback(
    async (prompt: string, config?: VeoVideoConfig) => {
      setState(prev => ({ ...prev, isGenerating: true, error: null, progress: 0 }));

      try {
        const result = await client.generateFromPrompt(
          prompt,
          config,
          options.storyId,
          options.pageNumber,
          options.returnOperationOnly
        );

        if (result.success) {
          setState(prev => ({
            ...prev,
            isGenerating: false,
            videoUrl: result.videoUrl || null,
            operationName: result.operationName || null,
            progress: 100,
          }));

          if (result.videoUrl && options.onSuccess) {
            options.onSuccess(result.videoUrl);
          }
        } else {
          const error = result.error || 'Unknown error occurred';
          setState(prev => ({
            ...prev,
            isGenerating: false,
            error,
            progress: 0,
          }));

          if (options.onError) {
            options.onError(error);
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        setState(prev => ({
          ...prev,
          isGenerating: false,
          error: errorMessage,
          progress: 0,
        }));

        if (options.onError) {
          options.onError(errorMessage);
        }
      }
    },
    [client, options]
  );

  const generateFromImage = useCallback(
    async (prompt: string, imageData: string, config?: VeoVideoConfig) => {
      setState(prev => ({ ...prev, isGenerating: true, error: null, progress: 0 }));

      try {
        const result = await client.generateFromImage(
          prompt,
          imageData,
          config,
          options.storyId,
          options.pageNumber,
          options.returnOperationOnly
        );

        if (result.success) {
          setState(prev => ({
            ...prev,
            isGenerating: false,
            videoUrl: result.videoUrl || null,
            operationName: result.operationName || null,
            progress: 100,
          }));

          if (result.videoUrl && options.onSuccess) {
            options.onSuccess(result.videoUrl);
          }
        } else {
          const error = result.error || 'Unknown error occurred';
          setState(prev => ({
            ...prev,
            isGenerating: false,
            error,
            progress: 0,
          }));

          if (options.onError) {
            options.onError(error);
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        setState(prev => ({
          ...prev,
          isGenerating: false,
          error: errorMessage,
          progress: 0,
        }));

        if (options.onError) {
          options.onError(errorMessage);
        }
      }
    },
    [client, options]
  );

  const generateWithReferences = useCallback(
    async (prompt: string, referenceImages: VeoReferenceImage[], config?: VeoVideoConfig) => {
      setState(prev => ({ ...prev, isGenerating: true, error: null, progress: 0 }));

      try {
        const result = await client.generateWithReferences(
          prompt,
          referenceImages,
          config,
          options.storyId,
          options.pageNumber
        );

        if (result.success) {
          setState(prev => ({
            ...prev,
            isGenerating: false,
            videoUrl: result.videoUrl || null,
            operationName: result.operationName || null,
            progress: 100,
          }));

          if (result.videoUrl && options.onSuccess) {
            options.onSuccess(result.videoUrl);
          }
        } else {
          const error = result.error || 'Unknown error occurred';
          setState(prev => ({
            ...prev,
            isGenerating: false,
            error,
            progress: 0,
          }));

          if (options.onError) {
            options.onError(error);
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        setState(prev => ({
          ...prev,
          isGenerating: false,
          error: errorMessage,
          progress: 0,
        }));

        if (options.onError) {
          options.onError(errorMessage);
        }
      }
    },
    [client, options]
  );

  const reset = useCallback(() => {
    setState({
      isGenerating: false,
      progress: 0,
      videoUrl: null,
      error: null,
      operationName: null,
    });
  }, []);

  return {
    ...state,
    generateFromPrompt,
    generateFromImage,
    generateWithReferences,
    reset,
  };
}
