'use server';

/**
 * Server Actions for Video Generation
 * 
 * ⚠️ IMPORTANT: VideoGenerationService is server-only due to GeminiService dependencies.
 * This server action provides the only way to access video generation from client code.
 */

import { createVideoGenerationService } from '@/services/video-generation';
import type {
  VideoGenerationInput,
  VideoGenerationResult,
} from '@/services/video-generation';
import type { Story } from '@/types';
import { getErrorMessage } from '@/lib/supabase/errors';

/**
 * Convert Blob to base64 string (server-side)
 */
async function blobToBase64(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  return buffer.toString('base64');
}

/**
 * Convert base64 string to Blob (server-side)
 */
function base64ToBlob(base64: string, mimeType: string): Blob {
  const buffer = Buffer.from(base64, 'base64');
  return new Blob([buffer], { type: mimeType });
}

/**
 * Server-side result type (with base64 encoded blobs)
 */
export interface VideoGenerationActionResult {
  success: boolean;
  videoBlobBase64?: string;
  videoUrl?: string;
  thumbnailBase64?: string;
  duration?: number;
  story?: Story;
  error?: string;
}

/**
 * Generate video from audio input
 * 
 * This server action handles video generation from audio.
 * Progress updates are not supported in server actions, so the client
 * will show a generic "processing" state.
 * 
 * @param input - Video generation input with base64 audio data
 * @returns Video generation result with base64 encoded blobs
 */
export async function generateVideoFromAudioAction(
  input: Omit<VideoGenerationInput, 'audioBlob'> & { audioBlobBase64: string }
): Promise<VideoGenerationActionResult> {
  try {
    // Convert base64 audio back to Blob
    const audioBlob = base64ToBlob(input.audioBlobBase64, input.mimeType);

    // Create service instance (server-only)
    const service = createVideoGenerationService();

    // Prepare input with Blob
    const videoInput: VideoGenerationInput = {
      audioBlob,
      audioBase64: input.audioBase64,
      mimeType: input.mimeType,
      styleId: input.styleId,
      context: input.context,
    };

    // Generate video (without progress callbacks since server actions don't support streaming)
    const result = await service.generateVideoFromAudio(videoInput, {});

    // Convert Blobs to base64 for transmission
    const videoBlobBase64 = await blobToBase64(result.videoBlob);
    const thumbnailBase64 = await blobToBase64(result.metadata.thumbnail);

    return {
      success: true,
      videoBlobBase64,
      videoUrl: result.videoUrl,
      thumbnailBase64,
      duration: result.metadata.duration,
      story: result.story,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}
