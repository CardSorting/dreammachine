/**
 * Main hook for story generation
 * Orchestrates state management, polling, and story generation logic
 * Refactored to use React Query for server state management
 * 
 * This hook coordinates:
 * - Local UI state (via useStoryGenerationState)
 * - Server state polling (via useJobStatusQuery)
 * - Story generation mutations (via useStoryGenerationMutation)
 * - Error handling (via useErrorBoundary)
 * 
 * All orchestration logic is simplified and optimized for performance.
 */

import { useCallback, useMemo } from 'react';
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

  // Memoize job status query callbacks to prevent unnecessary re-renders
  const handleJobStatusSuccess = useCallback((data: any) => {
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
  }, [setProgress, setSuccess, setError, setJobId]);

  const handleJobStatusError = useCallback((error: Error) => {
    logError(error, 'JobStatusQuery');
    const errorMessage = handleError(error);
    setError(errorMessage);
    setJobId(null); // Stop polling on error
  }, [logError, handleError, setError, setJobId]);

  // Use React Query for job status polling
  // Callbacks are memoized to prevent unnecessary re-renders
  // Result is not used directly - callbacks handle all state updates
  useJobStatusQuery(jobId, {
    enabled: jobId !== null,
    onSuccess: handleJobStatusSuccess,
    onError: handleJobStatusError,
  });

  // Story generation mutation
  const mutation = useStoryGenerationMutation();

  /**
   * Main generate story function with optimistic updates
   * Handles both queue-based (async) and synchronous story generation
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

        // Handle discriminated union result
        if ('success' in result) {
          if (result.success) {
            if ('jobId' in result && result.jobId) {
              // Queue-based result (async processing)
              setJobId(result.jobId as string); // Convert branded type to string for state
              // Polling will be handled by useJobStatusQuery
              return;
            } else if ('story' in result && result.story) {
              // Synchronous result with story
              setSuccess(result.story);
              return;
            }
          } else {
            // Error result
            setError(result.error);
            return;
          }
        }

        // Legacy format handling (backward compatibility)
        if (result.jobId) {
          setJobId(result.jobId);
          return;
        }
        if (result.story) {
          setSuccess(result.story);
        } else if (result.error) {
          setError(result.error);
        }
      } catch (e: unknown) {
        // Log and handle error consistently using centralized error handling
        logError(e, 'StoryGeneration');
        const errorMessage = handleError(e);
        setError(errorMessage);
        setJobId(null); // Stop polling on error
      }
    },
    [mutation, setProcessing, setSuccess, setError, setJobId, handleError, logError]
  );

  // Memoize reset story callback
  const resetStory = useCallback(() => {
    reset();
    setJobId(null);
  }, [reset, setJobId]);

  // Memoize isGenerating computation
  const isGenerating = useMemo(
    () => mutation.isPending || jobId !== null,
    [mutation.isPending, jobId]
  );

  // Memoize return object for stable reference
  return useMemo(
    () => ({
      appState,
      setAppState,
      story,
      loadingStatus,
      loadingProgress,
      error,
      generateStory,
      resetStory,
      isGenerating,
    }),
    [
      appState,
      setAppState,
      story,
      loadingStatus,
      loadingProgress,
      error,
      generateStory,
      resetStory,
      isGenerating,
    ]
  );
};
