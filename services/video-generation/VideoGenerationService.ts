/**
 * Video Generation Service
 * Generates story structure from audio input (server-side only)
 * 
 * Flow:
 * 1. Generate story structure in-memory from audio (using Gemini)
 * 2. Return story structure to client
 * 
 * ⚠️ IMPORTANT: This service is server-only and only generates story structure.
 * Video rendering must be done client-side using VideoExportService.
 */

import { Story } from '../../types';

export interface VideoGenerationInput {
  audioBlob: Blob;
  audioBase64: string;
  mimeType: string;
  styleId?: string;
  context?: string;
}

/**
 * Story generation result (server-side only)
 * Video rendering is handled client-side
 */
export interface StoryGenerationResult {
  story: Story; // Story structure with pages and image prompts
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
 * Handles the complete flow from audio to video
 */
export class VideoGenerationService {
  /**
   * Generate story structure from audio input (server-side only)
   * 
   * This method only generates the story structure using Gemini.
   * Video rendering must be done client-side using VideoExportService.
   * 
   * @param input - Audio input data
   * @param options - Generation options
   * @returns Story generation result
   */
  async generateStoryFromAudio(
    input: VideoGenerationInput,
    options: VideoGenerationOptions = {}
  ): Promise<StoryGenerationResult> {
    // Runtime check: This service should only be used server-side
    if (typeof window !== 'undefined') {
      throw new Error('VideoGenerationService can only be used server-side. Use server actions or API routes instead.');
    }

    const { onStoryProgress, signal } = options;

    try {
      // Generate story structure in-memory
      onStoryProgress?.('Analyzing audio and generating story structure...', 10);
      
      // Use dynamic import with string concatenation to prevent static analysis
      // This ensures server-only code is not bundled in client code
      const geminiServerPath = '../gemini/' + 'server';
      const geminiModule = await import(geminiServerPath);
      const geminiService = geminiModule.GeminiServiceFactory.create({
        requireAuth: false, // Video generation may not have user context
        trackUsage: true,
      });
      const story = await geminiService.generateFromAudio({
        audioBase64: input.audioBase64,
        mimeType: input.mimeType,
        context: input.context,
      });

      // Attach metadata to story (style)
      if (input.styleId) {
        story.styleId = input.styleId;
      }

      onStoryProgress?.('Story structure generated.', 100);

      return {
        story,
      };
    } catch (error: any) {
      if (signal?.aborted || error.message?.includes('aborted')) {
        throw new Error('Story generation aborted');
      }
      throw new Error(`Story generation failed: ${error.message || 'Unknown error'}`);
    }
  }

  /**
   * @deprecated Use generateStoryFromAudio instead. This method is kept for backward compatibility.
   * Generate video from audio input - now only generates story structure
   */
  async generateVideoFromAudio(
    input: VideoGenerationInput,
    options: VideoGenerationOptions = {}
  ): Promise<StoryGenerationResult> {
    return this.generateStoryFromAudio(input, options);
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
 */
export async function generateStoryFromAudio(
  input: VideoGenerationInput,
  options: VideoGenerationOptions = {}
): Promise<StoryGenerationResult> {
  const service = createVideoGenerationService();
  return service.generateStoryFromAudio(input, options);
}

/**
 * @deprecated Use generateStoryFromAudio instead
 */
export async function generateVideoFromAudio(
  input: VideoGenerationInput,
  options: VideoGenerationOptions = {}
): Promise<StoryGenerationResult> {
  return generateStoryFromAudio(input, options);
}
