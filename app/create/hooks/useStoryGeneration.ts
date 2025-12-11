/**
 * Main hook for story generation
 * Orchestrates state management, polling, and story generation logic
 * Refactored to use React Query for server state management
 */

import { useCallback } from 'react';
import { AppState } from '@/types';
import { useStoryGenerationState } from './useStoryGenerationState';
import { useJobStatusQuery } from './useJobStatusQuery';
import { useStoryGenerationMutation } from './useStoryGenerationMutation';
import { useErrorBoundary } from './useErrorBoundary';
import { LOADING_MESSAGES, ERROR_MESSAGES, INITIAL_PROGRESS } from '../constants';
import type { StoryGenerationInput } from '../types';

export const useStoryGeneration = (initialState: AppState = AppState.INPUT) => {
  const { handleError, logError } = useErrorBoundary();
  const {
    appState,
    story,
    loadingStatus,
    loadingProgress,
    error,
    setAppState,
    setProcessing,
    setProgress,
    setSuccess,
    setError,
    reset,
    setJobId,
    jobId,
  } = useStoryGenerationState(initialState);

  // Use React Query for job status polling
  const { data: jobStatus, error: jobStatusError } = useJobStatusQuery(jobId, {
    enabled: jobId !== null,
    onSuccess: (data) => {
      // Update progress from job status
      if (data.progress) {
        setProgress(data.progress.progress || 0, data.progress.message || '');
      }

      // Handle completion
      if (data.state === 'completed' && data.result?.success && data.result.story) {
        setSuccess(data.result.story);
        setJobId(null); // Stop polling
      }

      // Handle failure
      if (data.state === 'failed' || (data.result && !data.result.success)) {
        setError(data.error || data.result?.error || ERROR_MESSAGES.STORY_GENERATION_FAILED);
        setJobId(null); // Stop polling
      }
    },
    onError: (error) => {
      logError(error, 'JobStatusQuery');
      const errorMessage = handleError(error);
      setError(errorMessage);
      setJobId(null); // Stop polling on error
    },
  });

  // Story generation mutation
  const mutation = useStoryGenerationMutation();

  /**
   * Main generate story function with optimistic updates
   */
  const generateStory = useCallback(
    async (input: StoryGenerationInput) => {
      // Set initial processing state (optimistic update)
      const loadingMessage =
        input.type === 'audio' ? LOADING_MESSAGES.AUDIO : LOADING_MESSAGES.TEXT;
      setProcessing(loadingMessage, INITIAL_PROGRESS);

      try {
        // Execute mutation
        const result = await mutation.mutateAsync(input);

        // Handle queue-based result
        if (result.jobId) {
          setJobId(result.jobId);
          // Polling will be handled by useJobStatusQuery
          return;
        }

        // Handle synchronous result
        if (result.story) {
          setSuccess(result.story);
        } else if (result.error) {
          setError(result.error);
        }
      } catch (e: unknown) {
        // Log and handle error consistently
        logError(e, 'StoryGeneration');
        const errorMessage = handleError(e);
        setError(errorMessage);
        setJobId(null); // Stop polling on error
      }
    },
    [mutation, setProcessing, setSuccess, setError, setJobId]
  );

  return {
    appState,
    setAppState,
    story,
    loadingStatus,
    loadingProgress,
    error,
    generateStory,
    resetStory: useCallback(() => {
      reset();
      setJobId(null);
    }, [reset, setJobId]),
    isGenerating: mutation.isPending || jobId !== null,
  };
};
