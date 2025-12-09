
import { useState, useEffect, useRef } from 'react';
import { AppState, Story } from '../types';
import { generateStoryStructure, generateStoryStructureFromAudio } from '../services/geminiService';
import { saveAudio } from '../services/storageService';
import { saveStoryAction } from '@/app/actions/stories';
import { useAuth } from './useAuth';
import { enqueueStoryGenerationTextAction, enqueueStoryGenerationAudioAction } from '../app/actions/queue';
import type { JobStatusResponse } from '../lib/queues/types';

interface StoryGenerationState {
  appState: AppState;
  story: Story | null;
  loadingStatus: string;
  loadingProgress: number;
  error: string | null;
}

interface GenerateInput {
  type: 'text' | 'audio';
  data: string;
  mimeType?: string;
  file?: File;
  styleId?: string;
  context?: string;
  useQueue?: boolean; // Option to use queue for async processing
}

export const useStoryGeneration = (initialState: AppState = AppState.INPUT) => {
  const { user } = useAuth();
  const [state, setState] = useState<StoryGenerationState>({
    appState: initialState,
    story: null,
    loadingStatus: '',
    loadingProgress: 0,
    error: null,
  });
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const currentJobIdRef = useRef<string | null>(null);

  const setAppState = (appState: AppState) => setState(prev => ({ ...prev, appState }));

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  // Poll job status
  const pollJobStatus = async (jobId: string) => {
    try {
      const response = await fetch(`/api/queue/status/${jobId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch job status');
      }
      const status: JobStatusResponse = await response.json();

      // Update progress
      if (status.progress) {
        setState(prev => ({
          ...prev,
          loadingProgress: status.progress?.progress || prev.loadingProgress,
          loadingStatus: status.progress?.message || prev.loadingStatus,
        }));
      }

      // Handle completion
      if (status.state === 'completed' && status.result?.success && status.result.story) {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
        currentJobIdRef.current = null;

        setState({
          appState: AppState.VIEWING,
          story: status.result.story,
          loadingStatus: '',
          loadingProgress: 100,
          error: null,
        });
        return;
      }

      // Handle failure
      if (status.state === 'failed' || (status.result && !status.result.success)) {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
        currentJobIdRef.current = null;

        setState(prev => ({
          ...prev,
          appState: AppState.ERROR,
          error: status.error || status.result?.error || 'Story generation failed',
        }));
        return;
      }

      // Continue polling if job is still in progress
      if (status.state === 'waiting' || status.state === 'active' || status.state === 'delayed') {
        // Polling continues via interval
        return;
      }
    } catch (error) {
      console.error('Error polling job status:', error);
      // Don't stop polling on transient errors
    }
  };

  const generateStory = async (input: GenerateInput) => {
    setState(prev => ({
      ...prev,
      appState: AppState.PROCESSING_TEXT,
      loadingStatus: input.type === 'audio' ? 'Listening to your audio...' : 'Reading your essay...',
      loadingProgress: 10,
      error: null
    }));

    try {
      // Use queue-based generation if requested and user is authenticated
      if (input.useQueue && user) {
        // Stop any existing polling
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }

        // Step 0: Save Audio if present
        let audioId: string | undefined;
        if (input.type === 'audio' && input.file) {
          audioId = `audio-${Date.now()}`;
          await saveAudio(audioId, input.file);
        }

        // Enqueue job
        let jobId: string;
        if (input.type === 'audio') {
          if (!input.mimeType) throw new Error("Audio type missing");
          const result = await enqueueStoryGenerationAudioAction({
            audioBase64: input.data,
            mimeType: input.mimeType,
            context: input.context,
            styleId: input.styleId,
            audioId,
          });
          if (result.error || !result.jobId) {
            throw new Error(result.error || 'Failed to enqueue job');
          }
          jobId = result.jobId;
        } else {
          const result = await enqueueStoryGenerationTextAction({
            text: input.data,
            context: input.context,
            styleId: input.styleId,
          });
          if (result.error || !result.jobId) {
            throw new Error(result.error || 'Failed to enqueue job');
          }
          jobId = result.jobId;
        }

        // Start polling for job status
        currentJobIdRef.current = jobId;
        pollingIntervalRef.current = setInterval(() => {
          if (currentJobIdRef.current) {
            pollJobStatus(currentJobIdRef.current);
          }
        }, 2000); // Poll every 2 seconds

        // Initial poll
        await pollJobStatus(jobId);
        return;
      }

      // Fallback to synchronous generation
      // Step 0: Save Audio if present
      let audioId: string | undefined;
      if (input.type === 'audio' && input.file) {
        audioId = `audio-${Date.now()}`;
        await saveAudio(audioId, input.file);
      }

      // Step 1: Generate Story Structure (Text or Audio)
      let generatedStory: Story;
      
      if (input.type === 'audio') {
         if (!input.mimeType) throw new Error("Audio type missing");
         generatedStory = await generateStoryStructureFromAudio(input.data, input.mimeType, input.context);
      } else {
         generatedStory = await generateStoryStructure(input.data, input.context);
      }

      // Attach metadata
      if (audioId) generatedStory.audioId = audioId;
      if (input.styleId) generatedStory.styleId = input.styleId;

      // Step 2: Save to Supabase if user is authenticated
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

      // Step 3: Update State & Transition
      setState({
        appState: AppState.VIEWING,
        story: generatedStory,
        loadingStatus: '',
        loadingProgress: 100,
        error: null
      });

    } catch (e: any) {
      console.error(e);
      
      // Clean up polling on error
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
      currentJobIdRef.current = null;

      setState(prev => ({
        ...prev,
        appState: AppState.ERROR,
        error: e.message || "Something went wrong while weaving your story."
      }));
    }
  };

  const resetStory = () => {
    setState({
      appState: AppState.INPUT,
      story: null,
      loadingStatus: '',
      loadingProgress: 0,
      error: null
    });
  };

  return {
    ...state,
    setAppState,
    generateStory,
    resetStory
  };
};
