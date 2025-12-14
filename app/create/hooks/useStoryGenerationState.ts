/**
 * State management hook for story generation
 * 
 * @deprecated This hook is deprecated. Use `useVideoGenerationState` instead
 * for the video generation flow.
 * 
 * @see useVideoGenerationState for the current implementation
 * @see docs/CREATE_TO_VIDEO_FLOW.md for flow documentation
 */

import { useState, useCallback, useMemo } from 'react';
import { AppState, Story } from '@/types';

interface StoryGenerationState {
  appState: AppState;
  story: Story | null;
  loadingStatus: string;
  loadingProgress: number;
  error: string | null;
  jobId: string | null;
}

const initialState: StoryGenerationState = {
  appState: AppState.INPUT,
  story: null,
  loadingStatus: '',
  loadingProgress: 0,
  error: null,
  jobId: null,
};

export function useStoryGenerationState(
  initialAppState: AppState = AppState.INPUT
) {
  const [state, setState] = useState<StoryGenerationState>({
    ...initialState,
    appState: initialAppState,
  });

  const setAppState = useCallback((appState: AppState) => {
    setState((prev) => {
      // Only update if the state actually changed to prevent unnecessary re-renders
      if (prev.appState === appState) {
        return prev;
      }
      return { ...prev, appState };
    });
  }, []);

  const setProcessing = useCallback((status: string, progress: number = 0) => {
    setState((prev) => ({
      ...prev,
      appState: AppState.PROCESSING_TEXT,
      loadingStatus: status,
      loadingProgress: progress,
      error: null,
    }));
  }, []);

  const setProgress = useCallback((progress: number, message?: string) => {
    setState((prev) => ({
      ...prev,
      loadingProgress: progress,
      loadingStatus: message || prev.loadingStatus,
    }));
  }, []);

  const setSuccess = useCallback((story: Story) => {
    setState((prev) => ({
      ...prev,
      appState: AppState.VIDEO_READY,
      story,
      loadingStatus: '',
      loadingProgress: 100,
      error: null,
    }));
  }, []);

  const setError = useCallback((error: string) => {
    setState((prev) => ({
      ...prev,
      appState: AppState.ERROR,
      error,
    }));
  }, []);

  const setJobId = useCallback((jobId: string | null) => {
    setState((prev) => {
      // Only update if jobId actually changed
      if (prev.jobId === jobId) {
        return prev;
      }
      return { ...prev, jobId };
    });
  }, []);

  const reset = useCallback(() => {
    setState({
      appState: AppState.INPUT,
      story: null,
      loadingStatus: '',
      loadingProgress: 0,
      error: null,
      jobId: null,
    });
  }, []);

  // Memoize state object to prevent unnecessary re-renders
  // Only create new object reference when state actually changes
  const memoizedState = useMemo(() => state, [
    state.appState,
    state.story,
    state.loadingStatus,
    state.loadingProgress,
    state.error,
    state.jobId,
  ]);

  return {
    ...memoizedState,
    setAppState,
    setProcessing,
    setProgress,
    setSuccess,
    setError,
    setJobId,
    reset,
  };
}
