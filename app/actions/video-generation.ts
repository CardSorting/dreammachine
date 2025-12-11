'use server';

/**
 * Server Actions for Video Generation
 * 
 * ⚠️ IMPORTANT: VideoGenerationOrchestrator is server-only due to GeminiService dependencies.
 * This server action generates story structure and images from audio. Video rendering is done client-side.
 */

import { createVideoGenerationOrchestrator } from '@/services/video-generation';
import type { VideoGenerationInput } from '@/services/video-generation';
import type { Story } from '@/types';
import { getErrorMessage } from '@/lib/supabase/errors';
import { base64ToBlob } from '@/utils/blobUtils';
import { createSerializableError } from '@/services/shared/errors/VideoGenerationErrors';
import { getStylePromptModifier } from '@/data/styles/registry';

/**
 * Server-side result type for story generation
 */
export interface StoryGenerationActionResult {
  success: boolean;
  story?: Story;
  error?: string;
  imageJobIds?: string[]; // Job IDs for tracking image generation progress
  progressStage?: 'audio-analysis' | 'image-generation' | 'complete'; // Progress stage information
  errorDetails?: {
    code: string;
    recoverable: boolean;
    context?: {
      stage?: string;
      pageIndex?: number;
    };
  }; // Detailed error information
}

/**
 * Generate story structure and images from audio input
 * 
 * This server action generates:
 * 1. Story structure using Gemini
 * 2. All images using Replicate API
 * 
 * Video rendering must be done client-side using VideoExportService.
 * 
 * @param input - Story generation input with base64 audio data
 * @returns Story generation result with images
 */
export async function generateVideoFromAudioAction(
  input: Omit<VideoGenerationInput, 'audioBlob'> & { audioBlobBase64: string }
): Promise<StoryGenerationActionResult> {
  try {
    // Convert base64 audio back to Blob
    const audioBlob = base64ToBlob(input.audioBlobBase64, input.mimeType);

    // Prepare input with Blob
    const videoInput: VideoGenerationInput = {
      audioBlob,
      audioBase64: input.audioBase64,
      mimeType: input.mimeType,
      styleId: input.styleId,
      context: input.context,
    };

    // Create orchestrator with style modifier
    const styleModifier = input.styleId ? getStylePromptModifier(input.styleId) : '';
    const orchestrator = createVideoGenerationOrchestrator(styleModifier, {
      useQueue: true,
    });

    // Generate story structure and images (server-side only)
    const result = await orchestrator.generateStoryFromAudio(videoInput, {
      useQueue: true,
    });

    return {
      success: true,
      story: result.story,
      imageJobIds: result.imageJobIds, // Return job IDs for client-side tracking
      progressStage: 'complete' as const,
    };
  } catch (error: unknown) {
    // Create serializable error with context
    const serializableError = createSerializableError(error, {
      stage: 'story-generation',
    });

    return {
      success: false,
      error: getErrorMessage(error),
      errorDetails: {
        code: serializableError.code,
        recoverable: serializableError.recoverable,
        context: serializableError.context,
      },
    };
  }
}
