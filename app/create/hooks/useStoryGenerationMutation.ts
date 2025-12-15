/**
 * React Query mutation hook for story generation
 * Handles story generation with queue-based async processing
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { saveAudioIfPresent } from '../utils/storyGenerationUtils';
import { ERROR_MESSAGES } from '../constants';
import { jobStatusKeys } from '../utils/queryKeys';
import type { StoryGenerationInput, StoryGenerationMutationResult, JobId } from '../types';
import { createJobId } from '../types';

/**
 * Hook for story generation mutation with queue-based processing
 */
export function useStoryGenerationMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: StoryGenerationInput): Promise<StoryGenerationMutationResult> => {
      if (!user) {
        throw new Error('Authentication required');
      }

      // Save audio if present
      const audioId = await saveAudioIfPresent(input.type, input.file);

      // Validate audio input if needed
      if (input.type === 'audio' && !input.mimeType) {
        throw new Error(ERROR_MESSAGES.AUDIO_TYPE_MISSING);
      }

      // Enqueue job using API route (server-only code must be called via API)
      const response = await fetch('/api/story-generation/jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: input.type === 'audio' ? 'generate-story-audio' : 'generate-story-text',
          input: {
            ...(input.type === 'audio' 
              ? {
                  audioBase64: input.data,
                  mimeType: input.mimeType!,
                  context: input.context,
                }
              : {
                  text: input.data,
                  context: input.context,
                }
            ),
            styleId: input.styleId,
          },
          ...(audioId && { audioId }),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.error || 'Failed to submit story generation job');
      }

      const { jobId } = await response.json();
      return { success: true as const, jobId: createJobId(jobId) };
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
