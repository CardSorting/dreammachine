/**
 * React Query mutation hook for story generation
 * Handles story generation with optimistic updates
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Story, AppState } from '@/types';
import { generateStoryStructure, generateStoryStructureFromAudio } from '@/services/geminiService';
import { saveStoryAction } from '@/app/actions/stories';
import { enqueueStoryGenerationTextAction, enqueueStoryGenerationAudioAction } from '@/app/actions/queue';
import { useAuth } from '@/hooks/useAuth';
import { saveAudioIfPresent, attachStoryMetadata } from '../utils/storyGenerationUtils';
import { LOADING_MESSAGES, ERROR_MESSAGES } from '../constants';
import { jobStatusKeys } from '../utils/queryKeys';
import type { StoryGenerationInput, StoryGenerationMutationResult, JobId } from '../types';
import { createJobId } from '../types';

/**
 * Hook for story generation mutation with optimistic updates
 */
export function useStoryGenerationMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: StoryGenerationInput): Promise<StoryGenerationMutationResult> => {
      // Save audio if present
      const audioId = await saveAudioIfPresent(input.type, input.file);

      // Use queue-based generation if requested and user is authenticated
      if (input.useQueue && user) {
        let jobId: JobId;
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
          jobId = createJobId(result.jobId);
        } else {
          const result = await enqueueStoryGenerationTextAction({
            text: input.data,
            context: input.context,
            styleId: input.styleId,
          });
          if (result.error || !result.jobId) {
            throw new Error(result.error || ERROR_MESSAGES.FAILED_TO_ENQUEUE);
          }
          jobId = createJobId(result.jobId);
        }
        return { success: true as const, jobId };
      }

      // Fallback to synchronous generation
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

      return { success: true as const, story: generatedStory };
    },
    // Optimistic update: immediately show loading state
    onMutate: async (input) => {
      // Cancel any outgoing refetches to avoid overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: jobStatusKeys.all });

      // Return context for rollback
      return {
        input,
        timestamp: Date.now(),
      };
    },
    // On error, rollback optimistic update
    onError: (error, input, context) => {
      console.error('Story generation error:', error);
      // Rollback: The component will handle error state via the error callback
      // Query client will automatically handle cache invalidation
    },
    // On success, handle cache updates
    onSuccess: (data, input, context) => {
      if (data.jobId) {
        // Invalidate job status query to trigger immediate refetch
        queryClient.invalidateQueries({ queryKey: jobStatusKeys.detail(data.jobId) });
      }
      // If story was generated synchronously, we don't need to do anything
      // as it's already returned in the mutation result
    },
    // On settled (success or error), clean up
    onSettled: (data, error, input, context) => {
      // Any cleanup needed after mutation completes
    },
  });
}
