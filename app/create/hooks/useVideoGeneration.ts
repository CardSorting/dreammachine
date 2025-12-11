/**
 * Main hook for video generation
 * Orchestrates video generation directly from audio input
 * 
 * This hook coordinates:
 * - Local UI state
 * - Video generation from audio
 * - Error handling
 */

import { useCallback, useMemo, useRef, useEffect } from 'react';
import { AppState } from '@/types';
import { useVideoGenerationState } from './useVideoGenerationState';
import { createVideoGenerationService, VideoGenerationInput, VideoGenerationOptions } from '@/services/video-generation';
import { LOADING_MESSAGES, ERROR_MESSAGES, INITIAL_PROGRESS } from '../constants';
import type { StoryGenerationInput } from '../types';

export const useVideoGeneration = (initialState: AppState = AppState.INPUT) => {
  const {
    appState,
    videoResult,
    loadingStatus,
    loadingProgress,
    error,
    setAppState,
    setProcessing,
    setProgress,
    setVideoReady,
    setError,
    reset,
  } = useVideoGenerationState(initialState);

  const serviceRef = useRef<ReturnType<typeof createVideoGenerationService> | null>(null);

  // Initialize service with proper lifecycle management
  useEffect(() => {
    serviceRef.current = createVideoGenerationService();

    return () => {
      // Cleanup: clear service reference on unmount
      // Note: VideoGenerationService doesn't maintain persistent state,
      // but we clear the ref for consistency with useVideoExport pattern
      serviceRef.current = null;
    };
  }, []);

  /**
   * Main generate video function
   * Handles video generation from audio input
   */
  const generateVideo = useCallback(
    async (input: StoryGenerationInput) => {
      // Only support audio input for video generation
      if (input.type !== 'audio') {
        setError('Video generation only supports audio input');
        return;
      }

      if (!input.file || !input.mimeType) {
        setError(ERROR_MESSAGES.AUDIO_TYPE_MISSING);
        return;
      }

      // Set initial processing state
      setProcessing(LOADING_MESSAGES.AUDIO, INITIAL_PROGRESS);
      setAppState(AppState.GENERATING_VIDEO);

      try {
        // Convert file to blob and base64
        const audioBlob = input.file;
        const audioBase64 = input.data;

        // Prepare video generation input
        const videoInput: VideoGenerationInput = {
          audioBlob,
          audioBase64,
          mimeType: input.mimeType,
          styleId: input.styleId,
          context: input.context,
        };

        // Prepare options with progress callbacks
        const options: VideoGenerationOptions = {
          onStoryProgress: (message, progress) => {
            setProgress(progress, message);
          },
          onVideoProgress: (percent) => {
            // Map video progress (0-100) to overall progress (50-100)
            // Story generation is 0-50%, video generation is 50-100%
            const overallProgress = 50 + (percent * 0.5);
            setProgress(overallProgress, 'Generating video...');
          },
          onVideoStateChange: (state) => {
            if (state === 'ready') {
              setAppState(AppState.VIDEO_READY);
            }
          },
        };

        // Generate video
        const result = await serviceRef.current!.generateVideoFromAudio(videoInput, options);

        // Set success state
        setVideoReady(result);
        setAppState(AppState.VIDEO_READY);

      } catch (e: unknown) {
        const errorMessage = e instanceof Error ? e.message : ERROR_MESSAGES.STORY_GENERATION_FAILED;
        setError(errorMessage);
      }
    },
    [setProcessing, setProgress, setVideoReady, setError, setAppState]
  );

  // Memoize reset callback
  const resetVideo = useCallback(() => {
    reset();
  }, [reset]);

  // Memoize return object for stable reference
  return useMemo(
    () => ({
      appState,
      setAppState,
      videoResult,
      loadingStatus,
      loadingProgress,
      error,
      generateVideo,
      resetVideo,
    }),
    [
      appState,
      setAppState,
      videoResult,
      loadingStatus,
      loadingProgress,
      error,
      generateVideo,
      resetVideo,
    ]
  );
};
