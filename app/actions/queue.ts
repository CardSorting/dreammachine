'use server';

import { createClient } from '@/lib/supabase/server';
import { enqueueStoryGeneration } from '@/lib/queues/queueService';
import type {
  GenerateStoryTextJobData,
  GenerateStoryAudioJobData,
} from '@/lib/queues/types';

/**
 * Enqueue a story generation job from text input
 */
export async function enqueueStoryGenerationTextAction(input: {
  text: string;
  context?: string;
  styleId?: string;
}): Promise<{ jobId: string | null; error: string | null }> {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { jobId: null, error: 'User not authenticated' };
  }

  try {
    const jobData: Omit<GenerateStoryTextJobData, 'jobId'> = {
      userId: user.id,
      type: 'generate-story-text',
      input: {
        text: input.text,
        context: input.context,
        styleId: input.styleId,
      },
    };

    const { jobId } = await enqueueStoryGeneration(jobData);
    return { jobId, error: null };
  } catch (error: any) {
    console.error('Failed to enqueue story generation:', error);
    return {
      jobId: null,
      error: error.message || 'Failed to enqueue story generation',
    };
  }
}

/**
 * Enqueue a story generation job from audio input
 */
export async function enqueueStoryGenerationAudioAction(input: {
  audioBase64: string;
  mimeType: string;
  context?: string;
  styleId?: string;
  audioId?: string;
}): Promise<{ jobId: string | null; error: string | null }> {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { jobId: null, error: 'User not authenticated' };
  }

  try {
    const jobData: Omit<GenerateStoryAudioJobData, 'jobId'> = {
      userId: user.id,
      type: 'generate-story-audio',
      input: {
        audioBase64: input.audioBase64,
        mimeType: input.mimeType,
        context: input.context,
        styleId: input.styleId,
        audioId: input.audioId,
      },
    };

    const { jobId } = await enqueueStoryGeneration(jobData);
    return { jobId, error: null };
  } catch (error: any) {
    console.error('Failed to enqueue story generation:', error);
    return {
      jobId: null,
      error: error.message || 'Failed to enqueue story generation',
    };
  }
}

