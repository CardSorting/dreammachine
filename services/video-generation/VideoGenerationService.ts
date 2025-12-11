/**
 * Video Generation Service
 * Generates story structure and images from audio input (server-side only)
 * 
 * Flow:
 * 1. Generate story structure in-memory from audio (using Gemini)
 * 2. Generate all images server-side (using Replicate)
 * 3. Return complete story with images to client
 * 
 * ⚠️ IMPORTANT: This service is server-only.
 * Video rendering must be done client-side using VideoExportService.
 */

import { Story } from '../../types';
import { createServerImageService } from '../image-generation/server';
import { ImageGenerationOrchestrator } from './ImageGenerationOrchestrator';
import { getStylePromptModifier } from '../../data/styles/registry';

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
 * Handles the complete flow from audio to video
 */
export class VideoGenerationService {
  /**
   * Generate story structure and images from audio input (server-side only)
   * 
   * This method generates:
   * 1. Story structure using Gemini
   * 2. All images using Replicate API
   * 
   * Video rendering must be done client-side using VideoExportService.
   * 
   * @param input - Audio input data
   * @param options - Generation options
   * @returns Story generation result with images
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
      // Stage 1: Generate story structure in-memory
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

      onStoryProgress?.('Story structure generated. Generating images...', 30);

      // Stage 2: Generate all images server-side
      const styleModifier = getStylePromptModifier(story.styleId);
      const imageService = createServerImageService();
      const orchestrator = new ImageGenerationOrchestrator(imageService, styleModifier);

      const imageStats = await orchestrator.generateAllImages(
        story,
        (message, progress) => {
          // Map image generation progress (0-100) to overall progress (30-90)
          // Story generation is 0-30%, image generation is 30-90%, completion is 90-100%
          const overallProgress = 30 + (progress * 0.6);
          onStoryProgress?.(message, overallProgress);
        },
        signal
      );

      // Stage 3: Complete
      const imagesGenerated = imageStats.successful > 0;
      if (imagesGenerated) {
        onStoryProgress?.(
          `Complete: ${imageStats.successful}/${imageStats.total} images generated.`,
          100
        );
      } else {
        onStoryProgress?.(
          'Warning: No images were generated. Video export may have blank frames.',
          100
        );
      }

      return {
        story,
        imagesGenerated,
      };
    } catch (error: any) {
      if (signal?.aborted || error.message?.includes('aborted')) {
        throw new Error('Story generation aborted');
      }
      throw new Error(`Story generation failed: ${error.message || 'Unknown error'}`);
    }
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

