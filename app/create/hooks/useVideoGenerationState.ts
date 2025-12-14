/**
 * State management hook for video generation
 * Separated from business logic for better testability and maintainability
 */

import { useState, useCallback, useMemo } from 'react';
import { AppState } from '@/types';
import type { VideoGenerationResult } from '@/services/video-generation/client';
import { VideoGenerationStage } from '@/services/video-generation/progress/VideoGenerationProgressReporter';
import { detectStage } from '../utils/stageDetection';

interface VideoGenerationState {
  appState: AppState;
  videoResult: VideoGenerationResult | null;
  loadingStatus: string;
  loadingProgress: number;
  stage: VideoGenerationStage | null;
  error: string | null;
}

const initialState: VideoGenerationState = {
  appState: AppState.INPUT,
  videoResult: null,
  loadingStatus: '',
  loadingProgress: 0,
  stage: null,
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
    // Use optimistic initial progress if progress is 0
    const initialProgress = progress === 0 ? 5 : progress;
    const stage = detectStage(initialProgress, status);
    
    setState((prev) => ({
      ...prev,
      appState: AppState.GENERATING_VIDEO,
      loadingStatus: status,
      loadingProgress: initialProgress,
      stage,
      error: null,
    }));
  }, []);

  const setProgress = useCallback((progress: number, message?: string) => {
    setState((prev) => {
      const status = message || prev.loadingStatus;
      const stage = detectStage(progress, status);
      
      return {
        ...prev,
        loadingProgress: progress,
        loadingStatus: status,
        stage,
      };
    });
  }, []);

  const setVideoReady = useCallback((videoResult: VideoGenerationResult) => {
    setState((prev) => ({
      ...prev,
      appState: AppState.VIDEO_READY,
      videoResult,
      loadingStatus: '',
      loadingProgress: 100,
      stage: VideoGenerationStage.COMPLETE,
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
      stage: null,
      error: null,
    });
  }, []);

  const memoizedState = useMemo(() => state, [
    state.appState,
    state.videoResult,
    state.loadingStatus,
    state.loadingProgress,
    state.stage,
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
