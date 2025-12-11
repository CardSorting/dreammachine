/**
 * Main hook for story generation
 * Orchestrates state management, polling, and story generation logic
 * Refactored to follow DRY principles and separation of concerns
 */

import { useCallback } from 'react';
import { Story, AppState } from '@/types';
import { generateStoryStructure, generateStoryStructureFromAudio } from '@/services/geminiService';
import { saveStoryAction } from '@/app/actions/stories';
import { useAuth } from '@/hooks/useAuth';
import { enqueueStoryGenerationTextAction, enqueueStoryGenerationAudioAction } from '@/app/actions/queue';
import { useStoryGenerationState } from './useStoryGenerationState';
import { useJobPolling } from './useJobPolling';
import { useErrorBoundary } from './useErrorBoundary';
import { saveAudioIfPresent, attachStoryMetadata } from '../utils/storyGenerationUtils';
import { LOADING_MESSAGES, ERROR_MESSAGES, INITIAL_PROGRESS } from '../constants';
import type { StoryGenerationInput } from '../types';

export const useStoryGeneration = (initialState: AppState = AppState.INPUT) => {
  const { user } = useAuth();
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
  } = useStoryGenerationState(initialState);

  const { startPolling, stopPolling } = useJobPolling({
    onProgress: (progress, message) => {
      setProgress(progress, message);
    },
    onSuccess: (generatedStory: Story) => {
      setSuccess(generatedStory);
    },
    onError: (errorMessage: string) => {
      setError(errorMessage);
    },
  });

  /**
   * Generate story using queue-based async processing
   */
  const generateStoryWithQueue = useCallback(
    async (input: StoryGenerationInput) => {
      // Save audio if present
      const audioId = await saveAudioIfPresent(input.type, input.file);

      // Enqueue job
      let jobId: string;
      if (input.type === 'audio') {
        if (!input.mimeType) {
          throw new Error(ERROR_MESSAGES.AUDIO_TYPE_MISSING);
        }
        const result = await enqueueStoryGenerationAudioAction({
          audioBase64: input.data,
          mimeType: input.mimeType,
          context: input.context,
          styleId: input.styleId,
          audioId,
        });
        if (result.error || !result.jobId) {
          throw new Error(result.error || ERROR_MESSAGES.FAILED_TO_ENQUEUE);
        }
        jobId = result.jobId;
      } else {
        const result = await enqueueStoryGenerationTextAction({
          text: input.data,
          context: input.context,
          styleId: input.styleId,
        });
        if (result.error || !result.jobId) {
          throw new Error(result.error || ERROR_MESSAGES.FAILED_TO_ENQUEUE);
        }
        jobId = result.jobId;
      }

      // Start polling for job status
      startPolling(jobId);
    },
    [startPolling]
  );

  /**
   * Generate story synchronously (fallback)
   */
  const generateStorySynchronously = useCallback(
    async (input: StoryGenerationInput): Promise<Story> => {
      // Save audio if present
      const audioId = await saveAudioIfPresent(input.type, input.file);

      // Generate story structure
      let generatedStory: Story;
      if (input.type === 'audio') {
        if (!input.mimeType) {
          throw new Error(ERROR_MESSAGES.AUDIO_TYPE_MISSING);
        }
        generatedStory = await generateStoryStructureFromAudio(
          input.data,
          input.mimeType,
          input.context
        );
      } else {
        generatedStory = await generateStoryStructure(input.data, input.context);
      }

      // Attach metadata
      attachStoryMetadata(generatedStory, audioId, input.styleId);

      // Save to Supabase if user is authenticated
      if (user) {
        try {
          const { id: savedStoryId, error } = await saveStoryAction(generatedStory);
          if (!error && savedStoryId) {
            generatedStory.id = savedStoryId;
          } else if (error) {
            console.error('Failed to save story:', error);
            // Continue even if save fails
          }
        } catch (error) {
          console.error('Failed to save story:', error);
          // Continue even if save fails
        }
      }

      return generatedStory;
    },
    [user]
  );

  /**
   * Main generate story function
   */
  const generateStory = useCallback(
    async (input: StoryGenerationInput) => {
      // Set initial processing state
      const loadingMessage =
        input.type === 'audio' ? LOADING_MESSAGES.AUDIO : LOADING_MESSAGES.TEXT;
      setProcessing(loadingMessage, INITIAL_PROGRESS);

      try {
        // Use queue-based generation if requested and user is authenticated
        if (input.useQueue && user) {
          await generateStoryWithQueue(input);
          return;
        }

        // Fallback to synchronous generation
        const generatedStory = await generateStorySynchronously(input);
        setSuccess(generatedStory);
      } catch (e: unknown) {
        // Clean up polling on error
        stopPolling();

        // Log and handle error consistently
        logError(e, 'StoryGeneration');
        const errorMessage = handleError(e);
        setError(errorMessage);
      }
    },
    [user, setProcessing, setSuccess, setError, generateStoryWithQueue, generateStorySynchronously, stopPolling]
  );

  return {
    appState,
    setAppState,
    story,
    loadingStatus,
    loadingProgress,
    error,
    generateStory,
    resetStory: reset,
  };
};
