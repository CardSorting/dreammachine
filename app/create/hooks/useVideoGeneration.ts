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
import { generateVideoFromAudioAction } from '@/app/actions/video-generation';
import type { VideoGenerationResult } from '@/services/video-generation';
import { LOADING_MESSAGES, ERROR_MESSAGES, INITIAL_PROGRESS } from '../constants';
import type { StoryGenerationInput } from '../types';
import { blobToBase64 } from '@/utils/blobUtils';
import { saveAudio } from '@/services/storageService';
import { createVideoExportService, VideoExportServiceOptions } from '@/services/video-export';
import { generateAudioId } from '../utils/storyGenerationUtils';
import { createVideoGenerationCoordinator } from '@/services/video-generation/VideoGenerationCoordinator';
import { mapServerErrorToClientMessage } from '@/services/shared/errors/VideoGenerationErrors';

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

  // Video export service ref (client-side only)
  const videoServiceRef = useRef<ReturnType<typeof createVideoExportService> | null>(null);
  // Store story for when video is ready
  const storyRef = useRef<import('@/types').Story | null>(null);

  // Initialize video export service
  useEffect(() => {
    const options: VideoExportServiceOptions = {
      onProgress: (percent) => {
        // Map video export progress (0-100) to overall progress (50-100)
        // Story generation is 0-50%, video rendering is 50-100%
        setProgress(50 + percent * 0.5, 'Rendering video...');
      },
      onStateChange: (state) => {
        if (state === 'ready') {
          const result = videoServiceRef.current?.getResult();
          if (result && storyRef.current) {
            // Convert VideoExportResult to VideoGenerationResult format
            const videoResult: VideoGenerationResult = {
              videoBlob: result.videoBlob,
              videoUrl: result.videoUrl,
              metadata: {
                thumbnail: result.metadata.thumbnail,
                duration: result.metadata.duration,
              },
              story: storyRef.current,
            };
            setVideoReady(videoResult);
            setAppState(AppState.VIDEO_READY);
            // Clear story ref after use
            storyRef.current = null;
          }
        } else if (state === 'error') {
          setError('Video rendering failed');
          storyRef.current = null;
        }
      },
    };

    videoServiceRef.current = createVideoExportService(options);

    return () => {
      if (videoServiceRef.current) {
        videoServiceRef.current.cleanup();
      }
    };
  }, [setProgress, setVideoReady, setError, setAppState]);

  /**
   * Main generate video function
   * Handles story generation from audio (server-side) and video rendering (client-side)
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

        // Update progress
        setProgress(10, 'Analyzing audio and generating story structure...');

        // Stage 1: Call server action to generate story structure and images
        const actionResult = await generateVideoFromAudioAction({
          audioBlobBase64,
          audioBase64,
          mimeType: input.mimeType,
          styleId: input.styleId,
          context: input.context,
        });

        // Check for errors
        if (!actionResult.success || actionResult.error) {
          // Use error details if available for better error messages
          const errorMessage = actionResult.errorDetails
            ? mapServerErrorToClientMessage({
                message: actionResult.error || ERROR_MESSAGES.STORY_GENERATION_FAILED,
                code: actionResult.errorDetails.code,
                recoverable: actionResult.errorDetails.recoverable,
              })
            : actionResult.error || ERROR_MESSAGES.STORY_GENERATION_FAILED;
          setError(errorMessage);
          return;
        }

        if (!actionResult.story) {
          setError('Invalid response from server: story structure missing');
          return;
        }

        const story = actionResult.story;

        // Note: Image generation job IDs are returned but images are already generated
        // (orchestrator waits for completion server-side). Job IDs are available for
        // progress tracking if needed in the future.
        if (actionResult.imageJobIds && actionResult.imageJobIds.length > 0) {
          setProgress(45, `Generated ${actionResult.imageJobIds.length} images...`);
        }

        // Stage 2: Save audio to IndexedDB client-side
        setProgress(40, 'Preparing audio for video generation...');
        const audioId = generateAudioId();
        await saveAudio(audioId, audioBlob);
        story.audioId = audioId;

        // Store story for when video is ready
        storyRef.current = story;

        // Stage 3: Generate video using VideoExportService (client-side)
        setProgress(50, 'Starting video rendering...');
        
        if (!videoServiceRef.current) {
          setError('Video export service not initialized');
          storyRef.current = null;
          return;
        }

        // Export story to video (client-side, uses WebCodecs)
        await videoServiceRef.current.exportStory(story);

        // Result will be set via onStateChange callback when ready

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
