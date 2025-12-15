'use server';

/**
 * Server Actions for Video Generation
 * 
 * ⚠️ IMPORTANT: VideoGenerationOrchestrator is server-only due to GeminiService dependencies.
 * This server action generates story structure and images from audio. Video rendering is done client-side.
 */

import { createVideoGenerationOrchestrator } from '@/services/video-generation/VideoGenerationOrchestrator';
import type { VideoGenerationInput } from '@/services/video-generation/types';
import type { Story } from '@/types';
import { getErrorMessage } from '@/lib/neon/utils/errors';
import { base64ToBlob } from '@/utils/blobUtils';
import { createSerializableError } from '@/services/shared/errors/VideoGenerationErrors';
import * as storyService from '@/lib/neon/services/storyService';
import { requireUserId } from '@/lib/neon/auth/server';

/**
 * Server-side result type for story generation
 */
export interface StoryGenerationActionResult {
  success: boolean;
  story?: Story;
  storyId?: string; // ID of saved draft story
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
    // Get user ID for saving draft (optional - allow anonymous generation)
    let userId: string | null = null;
    try {
      userId = await requireUserId();
    } catch {
      // User not authenticated - proceed without saving draft
    }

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

    // Create orchestrator with styleId (resolves style modifier internally)
    const orchestrator = createVideoGenerationOrchestrator(input.styleId, {
      useQueue: true,
    });

    // Generate story structure and images (server-side only)
    const result = await orchestrator.generateStoryFromAudio(videoInput, {
      useQueue: true,
    });

    // Save story as draft if user is authenticated
    let storyId: string | undefined;
    if (userId && result.story) {
      try {
        storyId = await storyService.createStory({
          title: result.story.title,
          styleId: result.story.styleId,
          audioId: result.story.audioId,
          pages: [], // Videos don't have pages
        });
        // Update story object with the database ID
        result.story.id = storyId;
      } catch (saveError) {
        // Log but don't fail - draft saving is non-critical
        console.error('Failed to save story as draft:', saveError);
      }
    }

    return {
      success: true,
      story: result.story,
      storyId, // Return story ID so client can track the draft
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
