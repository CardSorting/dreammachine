/**
 * Video Generation Service
 * Thin wrapper around VideoGenerationOrchestrator for backward compatibility
 * 
 * ⚠️ IMPORTANT: This service is server-only.
 * Video rendering must be done client-side using VideoExportService.
 */

import { VideoGenerationOrchestrator } from './VideoGenerationOrchestrator';
import { getStylePromptModifier } from '../../data/styles/registry';
import type { Story } from '../../types';

export interface VideoGenerationInput {
  audioBlob: Blob;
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
 * Video Generation Service
 * Thin wrapper around VideoGenerationOrchestrator
 * Maintained for backward compatibility
 */
export class VideoGenerationService {
  /**
   * Generate story structure and images from audio input (server-side only)
   * Delegates to VideoGenerationOrchestrator
   * 
   * @param input - Audio input data
   * @param options - Generation options
   * @returns Story generation result with images
   */
  async generateStoryFromAudio(
    input: VideoGenerationInput,
    options: VideoGenerationOptions = {}
  ): Promise<StoryGenerationResult & { imageJobIds?: string[] }> {
    if (typeof window !== 'undefined') {
      throw new Error('VideoGenerationService can only be used server-side. Use server actions or API routes instead.');
    }

    const { onStoryProgress, signal } = options;
    const styleModifier = input.styleId ? getStylePromptModifier(input.styleId) : '';

    const orchestrator = new VideoGenerationOrchestrator(styleModifier, {
      onProgress: onStoryProgress,
      signal,
      useQueue: true,
    });

    return await orchestrator.generateStoryFromAudio(input, { signal, useQueue: true });
  }
}

/**
 * Create a video generation service instance
 */
export function createVideoGenerationService(): VideoGenerationService {
  return new VideoGenerationService();
}

/**
 * Generate story from audio (convenience function)
 * Maintained for backward compatibility
 */
export async function generateStoryFromAudio(
  input: VideoGenerationInput,
  options: VideoGenerationOptions = {}
): Promise<StoryGenerationResult & { imageJobIds?: string[] }> {
  const service = createVideoGenerationService();
  return service.generateStoryFromAudio(input, options);
}

