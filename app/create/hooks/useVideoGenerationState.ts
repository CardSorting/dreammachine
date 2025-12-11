/**
 * State management hook for video generation
 * Separated from business logic for better testability and maintainability
 */

import { useState, useCallback, useMemo } from 'react';
import { AppState } from '@/types';
import { VideoGenerationResult } from '@/services/video-generation';

interface VideoGenerationState {
  appState: AppState;
  videoResult: VideoGenerationResult | null;
  loadingStatus: string;
  loadingProgress: number;
  error: string | null;
}

const initialState: VideoGenerationState = {
  appState: AppState.INPUT,
  videoResult: null,
  loadingStatus: '',
  loadingProgress: 0,
  error: null,
};

export function useVideoGenerationState(
  initialAppState: AppState = AppState.INPUT
) {
  const [state, setState] = useState<VideoGenerationState>({
    ...initialState,
    appState: initialAppState,
  });

  const setAppState = useCallback((appState: AppState) => {
    setState((prev) => {
      if (prev.appState === appState) {
        return prev;
      }
      return { ...prev, appState };
    });
  }, []);

  const setProcessing = useCallback((status: string, progress: number = 0) => {
    setState((prev) => ({
      ...prev,
      appState: AppState.GENERATING_VIDEO,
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

  const setVideoReady = useCallback((videoResult: VideoGenerationResult) => {
    setState((prev) => ({
      ...prev,
      appState: AppState.VIDEO_READY,
      videoResult,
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

  const reset = useCallback(() => {
    setState({
      appState: AppState.INPUT,
      videoResult: null,
      loadingStatus: '',
      loadingProgress: 0,
      error: null,
    });
  }, []);

  const memoizedState = useMemo(() => state, [
    state.appState,
    state.videoResult,
    state.loadingStatus,
    state.loadingProgress,
    state.error,
  ]);

  return {
    ...memoizedState,
    setAppState,
    setProcessing,
    setProgress,
    setVideoReady,
    setError,
    reset,
  };
}
