/**
 * Video Generation Types
 * Type definitions for video generation flow
 * 
 * @module services/video-generation/types
 */

import type { Story } from '../../types';
import type { StoryGenerationInput } from '../../app/create/types';

/**
 * Video generation input
 */
export interface VideoGenerationInput {
  audioBlob: File | Blob; // Accept both File and Blob for flexibility
  audioBase64: string;
  mimeType: string;
  styleId?: string;
  context?: string;
}

/**
 * Story generation result (server-side only)
 * Includes story structure with generated images
 * Video rendering is handled client-side
 */
export interface StoryGenerationResult {
  story: Story; // Story structure with pages, image prompts, and generated images
  imagesGenerated: boolean; // Whether images were successfully generated
}

/**
 * Video generation result (client-side)
 * Includes both story structure and rendered video
 */
export interface VideoGenerationResult {
  videoBlob: Blob;
  videoUrl: string;
  metadata: {
    thumbnail: Blob;
    duration: number;
  };
  story: Story; // Story structure used for generation
}

/**
 * Video generation options
 */
export interface VideoGenerationOptions {
  /**
   * Progress callback for story generation phase
   */
  onStoryProgress?: (message: string, progress: number) => void;
  
  /**
   * Abort signal for cancellation
   */
  signal?: AbortSignal;
}

/**
 * Adapter function to convert StoryGenerationInput to VideoGenerationInput
 * For audio input types only
 */
export function adaptStoryGenerationInputToVideoGenerationInput(
  input: StoryGenerationInput
): VideoGenerationInput {
  if (input.type !== 'audio') {
    throw new Error('Only audio input is supported for video generation');
  }
  if (!input.file || !input.mimeType || !input.data) {
    throw new Error('Audio input requires file, mimeType, and data fields');
  }
  return {
    audioBlob: input.file,
    audioBase64: input.data,
    mimeType: input.mimeType,
    styleId: input.styleId,
    context: input.context,
  };
}
