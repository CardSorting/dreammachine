/**
 * Main hook for video generation
 * Orchestrates video generation directly from audio input
 * 
 * This hook coordinates:
 * - Local UI state
 * - Story generation from audio via server action (server-side)
 * - Video rendering using VideoExportService (client-side)
 * - Error handling
 * 
 * Flow:
 * 1. Call server action to generate story structure from audio (Gemini)
 * 2. Save audio to IndexedDB client-side
 * 3. Call VideoExportService to render video (WebCodecs)
 */

import { useCallback, useMemo, useRef, useEffect } from 'react';
import { AppState } from '@/types';
import { useVideoGenerationState } from './useVideoGenerationState';
import type { VideoGenerationResult } from '@/services/video-generation/client';
import { LOADING_MESSAGES, ERROR_MESSAGES, INITIAL_PROGRESS } from '../constants';
import type { StoryGenerationInput } from '../types';
import { createVideoExportService } from '@/services/video-export/VideoExportService';
import type { VideoExportServiceOptions } from '@/services/video-export/VideoExportService';
import { createVideoGenerationCoordinator } from '@/services/video-generation/client';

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

  // Video export service ref (client-side only) - managed for coordinator
  const videoServiceRef = useRef<ReturnType<typeof createVideoExportService> | null>(null);
  
  // Video generation coordinator - created once and reused
  const coordinatorRef = useRef<ReturnType<typeof createVideoGenerationCoordinator> | null>(null);

  // Initialize video export service and coordinator
  useEffect(() => {
    // Create coordinator once
    if (!coordinatorRef.current) {
      coordinatorRef.current = createVideoGenerationCoordinator();
    }

    // Create video export service for coordinator to use
    const options: VideoExportServiceOptions = {
      onStateChange: (state) => {
        if (state === 'error') {
          setError('Video rendering failed');
        }
      },
    };

    videoServiceRef.current = createVideoExportService(options);

    return () => {
      if (videoServiceRef.current) {
        videoServiceRef.current.cleanup();
      }
    };
  }, [setError]);

  /**
   * Main generate video function
   * Delegates to VideoGenerationCoordinator for all orchestration
   */
  const generateVideo = useCallback(
    async (input: StoryGenerationInput) => {
      // Validate input
      if (input.type !== 'audio') {
        setError('Video generation only supports audio input');
        return;
      }

      if (!input.file || !input.mimeType) {
        setError(ERROR_MESSAGES.AUDIO_TYPE_MISSING);
        return;
      }

      // Ensure coordinator and service are initialized
      if (!coordinatorRef.current || !videoServiceRef.current) {
        setError('Video generation service not initialized');
        return;
      }

      // Set initial processing state with optimistic progress
      // This provides immediate feedback before first real update
      setProcessing(LOADING_MESSAGES.AUDIO, 5); // Start at 5% for immediate feedback
      setAppState(AppState.GENERATING_VIDEO);

      try {
        // Delegate to coordinator - handles all orchestration
        const result = await coordinatorRef.current.generateVideo(input, {
          onProgress: (message, progress) => {
            setProgress(progress, message);
          },
          signal: undefined, // Can add abort signal support later if needed
          useQueue: true,
          videoExportService: videoServiceRef.current,
        });

        // Update state with result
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
