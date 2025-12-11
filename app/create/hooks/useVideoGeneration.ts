/**
 * Main hook for video generation
 * Orchestrates video generation directly from audio input
 * 
 * This hook coordinates:
 * - Local UI state
 * - Video generation from audio via server action
 * - Error handling
 * 
 * ⚠️ NOTE: VideoGenerationService is server-only and accessed via server actions.
 * Progress updates are simplified since server actions don't support streaming.
 */

import { useCallback, useMemo } from 'react';
import { AppState } from '@/types';
import { useVideoGenerationState } from './useVideoGenerationState';
import { generateVideoFromAudioAction } from '@/app/actions/video-generation';
import type { VideoGenerationResult } from '@/services/video-generation';
import { LOADING_MESSAGES, ERROR_MESSAGES, INITIAL_PROGRESS } from '../constants';
import type { StoryGenerationInput } from '../types';

/**
 * Convert Blob to base64 string (client-side)
 */
async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      // Remove data URL prefix if present
      const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Convert base64 string to Blob (client-side)
 */
function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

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

  /**
   * Main generate video function
   * Handles video generation from audio input via server action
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

        // Convert audio blob to base64 for server action
        const audioBlobBase64 = await blobToBase64(audioBlob);

        // Update progress (simplified - server actions don't support streaming)
        setProgress(20, 'Analyzing audio and generating story structure...');

        // Call server action
        const actionResult = await generateVideoFromAudioAction({
          audioBlobBase64,
          audioBase64,
          mimeType: input.mimeType,
          styleId: input.styleId,
          context: input.context,
        });

        // Check for errors
        if (!actionResult.success || actionResult.error) {
          setError(actionResult.error || ERROR_MESSAGES.STORY_GENERATION_FAILED);
          return;
        }

        // Convert base64 results back to Blobs
        if (!actionResult.videoBlobBase64 || !actionResult.thumbnailBase64 || !actionResult.story) {
          setError('Invalid response from server');
          return;
        }

        const videoBlob = base64ToBlob(actionResult.videoBlobBase64, 'video/mp4');
        const thumbnailBlob = base64ToBlob(actionResult.thumbnailBase64, 'image/jpeg');

        // Construct result in the expected format
        const result: VideoGenerationResult = {
          videoBlob,
          videoUrl: actionResult.videoUrl || URL.createObjectURL(videoBlob),
          metadata: {
            thumbnail: thumbnailBlob,
            duration: actionResult.duration || 0,
          },
          story: actionResult.story,
        };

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
