/**
 * Video Generation Orchestrator
 * Coordinates the complete video generation flow:
 * 1. Audio analysis (Gemini) - server-side
 * 2. Story structure generation - server-side
 * 3. Image generation (via queue) - server-side
 * 4. Video rendering - client-side (handled separately)
 * 
 * @module services/video-generation/VideoGenerationOrchestrator
 */

import type { Story } from '../../types';
import type { VideoGenerationInput, StoryGenerationResult } from './VideoGenerationService';
import type { IProgressReporter } from '../shared/progress/UnifiedProgressReporter';
import { CallbackProgressReporter } from '../shared/progress/CallbackProgressReporter';
import { NoOpProgressReporter } from '../shared/progress/NoOpProgressReporter';
import { UnifiedImageGenerationOrchestrator } from '../image-generation/core/UnifiedImageGenerationOrchestrator';
import { createServerImageService } from '../image-generation/server';
import { getStylePromptModifier } from '../../data/styles/registry';
import {
  AudioAnalysisError,
  StoryGenerationError,
  extractVideoGenerationErrorMessage,
} from '../shared/errors/VideoGenerationErrors';

/**
 * Video generation orchestrator options
 */
export interface VideoGenerationOrchestratorOptions {
  /**
   * Progress reporter (optional, will create callback-based if not provided)
   */
  progressReporter?: IProgressReporter;
  
  /**
   * Progress callback (used if progressReporter not provided)
   */
  onProgress?: (message: string, progress: number) => void;
  
  /**
   * Abort signal for cancellation
   */
  signal?: AbortSignal;
  
  /**
   * Whether to use queue for image generation (default: true)
   */
  useQueue?: boolean;
}

/**
 * Video Generation Orchestrator
 * Coordinates the entire video generation workflow
 */
export class VideoGenerationOrchestrator {
  private readonly progressReporter: IProgressReporter;
  private readonly imageOrchestrator: UnifiedImageGenerationOrchestrator;

  constructor(
    private readonly styleModifier: string,
    options: VideoGenerationOrchestratorOptions = {}
  ) {
    // Create progress reporter
    if (options.progressReporter) {
      this.progressReporter = options.progressReporter;
    } else if (options.onProgress) {
      this.progressReporter = new CallbackProgressReporter(options.onProgress);
    } else {
      this.progressReporter = new NoOpProgressReporter();
    }

    // Create image orchestrator (server-side only)
    if (typeof window === 'undefined') {
      const serverService = createServerImageService();
      this.imageOrchestrator = new UnifiedImageGenerationOrchestrator(
        serverService,
        undefined, // No client service
        undefined, // No cache (server-side)
        this.progressReporter,
        styleModifier
      );
    } else {
      throw new Error('VideoGenerationOrchestrator can only be used server-side');
    }
  }

  /**
   * Generate story structure and images from audio input
   * 
   * This orchestrates:
   * 1. Audio analysis and story structure generation (Gemini)
   * 2. Image generation (via queue or direct calls)
   * 
   * Video rendering must be done client-side using VideoExportService.
   * 
   * @param input - Audio input data
   * @param options - Generation options
   * @returns Story generation result with images and job IDs
   */
  async generateStoryFromAudio(
    input: VideoGenerationInput,
    options: VideoGenerationOrchestratorOptions = {}
  ): Promise<StoryGenerationResult & { imageJobIds?: string[] }> {
    const { signal, useQueue = true } = options;

    try {
      // Stage 1: Audio Analysis and Story Structure Generation
      this.progressReporter.update('audio-analysis', 10, 'Analyzing audio and generating story structure...');
      
      const story = await this.generateStoryStructure(input, signal);

      // Stage 2: Image Generation
      this.progressReporter.update('image-generation', 30, 'Story structure generated. Generating images...');

      const imageStats = await this.imageOrchestrator.generateBatch(
        story,
        {
          format: 'portrait', // Video uses portrait format
          batchSize: 6,
          abortSignal: signal,
          useQueue, // Use queue for better scalability
        }
      );

      // Stage 3: Complete
      const imagesGenerated = imageStats.successful > 0;
      if (imagesGenerated) {
        this.progressReporter.complete(
          `Complete: ${imageStats.successful}/${imageStats.total} images generated.`
        );
      } else {
        this.progressReporter.error(
          'Warning: No images were generated. Video export may have blank frames.'
        );
      }

      return {
        story,
        imagesGenerated,
        imageJobIds: imageStats.jobIds,
      };
    } catch (error) {
      if (signal?.aborted || (error instanceof Error && error.message.includes('aborted'))) {
        throw new Error('Story generation aborted');
      }

      const errorMessage = extractVideoGenerationErrorMessage(error);
      this.progressReporter.error(errorMessage);
      throw new StoryGenerationError(`Story generation failed: ${errorMessage}`, error);
    }
  }

  /**
   * Generate story structure from audio using Gemini
   */
  private async generateStoryStructure(
    input: VideoGenerationInput,
    signal?: AbortSignal
  ): Promise<Story> {
    if (signal?.aborted) {
      throw new Error('Operation aborted');
    }

    try {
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

      return story;
    } catch (error) {
      if (signal?.aborted) {
        throw new Error('Operation aborted');
      }
      throw new AudioAnalysisError(
        `Failed to generate story structure: ${extractVideoGenerationErrorMessage(error)}`,
        error
      );
    }
  }
}

/**
 * Create a video generation orchestrator instance
 * 
 * @param styleModifier - Style modifier for image generation
 * @param options - Orchestrator options
 * @returns Video generation orchestrator
 */
export function createVideoGenerationOrchestrator(
  styleModifier: string,
  options: VideoGenerationOrchestratorOptions = {}
): VideoGenerationOrchestrator {
  return new VideoGenerationOrchestrator(styleModifier, options);
}
