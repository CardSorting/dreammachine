/**
 * Video Generation Coordinator
 * Single entry point that coordinates entire video generation flow
 * Manages both server-side (Gemini + image generation) and client-side (video rendering) phases
 * 
 * @module services/video-generation/VideoGenerationCoordinator
 */

import type { Story } from '../../types';
import type { VideoGenerationInput, VideoGenerationResult } from './types';
import { adaptStoryGenerationInputToVideoGenerationInput } from './types';
import type { StoryGenerationInput } from '../../app/create/types';
import { VideoGenerationProgressReporter } from './progress/VideoGenerationProgressReporter';
import { CallbackProgressReporter } from '../shared/progress/CallbackProgressReporter';
import { getVideoGenerationConfig } from './config/VideoGenerationConfig';
import { createVideoGenerationError, mapServerErrorToClientMessage } from '../shared/errors/VideoGenerationErrors';
import { generateVideoFromAudioAction } from '../../app/actions/video-generation';
import { saveAudio } from '../storageService';
import { generateAudioId } from '../../app/create/utils/storyGenerationUtils';
import { createVideoExportService } from '../video-export/VideoExportService';
import type { VideoExportService, VideoExportServiceOptions } from '../video-export/VideoExportService';

/**
 * Coordinator options
 */
export interface VideoGenerationCoordinatorOptions {
  /**
   * Progress callback for aggregated progress updates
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
  
  /**
   * Video export service instance (optional, will be created if not provided)
   * If provided, caller is responsible for lifecycle management (cleanup)
   */
  videoExportService?: VideoExportService;
  
  /**
   * Video export service options (used only if videoExportService not provided)
   */
  videoExportOptions?: VideoExportServiceOptions;
}

/**
 * Video Generation Coordinator
 * Coordinates the entire video generation workflow across server and client boundaries
 */
export class VideoGenerationCoordinator {
  private readonly config = getVideoGenerationConfig();

  /**
   * Generate video from audio input
   * Coordinates server-side (story + images) and client-side (video rendering) phases
   * 
   * @param input - Story generation input (audio type only)
   * @param options - Generation options
   * @returns Video generation result
   */
  async generateVideo(
    input: StoryGenerationInput,
    options: VideoGenerationCoordinatorOptions = {}
  ): Promise<VideoGenerationResult> {
    const { onProgress, signal, useQueue = true, videoExportService, videoExportOptions } = options;

    // Validate input type
    if (input.type !== 'audio') {
      throw new Error('Video generation only supports audio input');
    }

    if (!input.file || !input.mimeType || !input.data) {
      throw new Error('Audio input requires file, mimeType, and data fields');
    }

    // Adapt StoryGenerationInput to VideoGenerationInput
    const videoInput = adaptStoryGenerationInputToVideoGenerationInput(input);

    // Validate client-side only
    if (typeof window === 'undefined') {
      throw new Error('VideoGenerationCoordinator.generateVideo can only be used client-side');
    }

    try {
      // Create progress reporter for consistent progress aggregation
      const baseReporter = new CallbackProgressReporter(onProgress || (() => {}));
      const progressReporter = new VideoGenerationProgressReporter(
        baseReporter,
        (aggregation) => {
          // The aggregated progress is already forwarded to baseReporter
          // This callback is for additional handling if needed
        }
      );

      // Stage 1: Server-side phase (0-50%)
      progressReporter.update('audio-analysis', 0, 'Starting video generation...');

      const serverResult = await this.generateStoryAndImages(videoInput, {
        onProgress: (message, progress) => {
          // Map server progress stages to progress reporter
          if (message.includes('audio') || message.includes('Analyzing')) {
            progressReporter.update('audio-analysis', progress, message);
          } else if (message.includes('image') || message.includes('Generated')) {
            progressReporter.update('image-generation', progress, message);
          } else {
            progressReporter.update('image-generation', progress, message);
          }
        },
        signal,
        useQueue,
      });

      if (!serverResult.story) {
        throw new Error('Story generation failed: no story returned');
      }

      const story = serverResult.story;

      // Stage 2: Save audio to IndexedDB (client-side)
      progressReporter.update('image-generation', this.config.progressStages.imageGeneration, 'Preparing audio for video generation...');
      const audioId = generateAudioId();
      await saveAudio(audioId, videoInput.audioBlob);
      story.audioId = audioId;

      // Stage 3: Client-side video rendering (50-100%)
      progressReporter.update('video-rendering', 0, 'Starting video rendering...');

      const videoResult = await this.renderVideo(story, {
        videoExportService,
        videoExportOptions: {
          ...videoExportOptions,
          onProgress: (percent) => {
            // Map video export progress to video-rendering stage
            progressReporter.update('video-rendering', percent, 'Rendering video...');
          },
          signal,
        },
      });

      progressReporter.complete('Video generation complete!');

      return {
        videoBlob: videoResult.videoBlob,
        videoUrl: videoResult.videoUrl,
        metadata: videoResult.metadata,
        story,
      };
    } catch (error) {
      if (signal?.aborted || (error instanceof Error && error.message.includes('aborted'))) {
        throw new Error('Video generation aborted');
      }

      // For server errors, the error message is already mapped
      // For video rendering errors, use createVideoGenerationError
      if (error instanceof Error && error.message.includes('Video export failed')) {
        const videoError = createVideoGenerationError(error, 'video');
        throw videoError;
      }
      
      // Re-throw error as-is (already has appropriate message)
      throw error;
    }
  }

  /**
   * Generate story structure and images (server-side phase)
   * Calls server action to generate story and images
   * 
   * @param input - Audio input data
   * @param options - Generation options
   * @returns Story generation result
   */
  private async generateStoryAndImages(
    input: VideoGenerationInput,
    options: {
      onProgress?: (message: string, progress: number) => void;
      signal?: AbortSignal;
      useQueue?: boolean;
    }
  ): Promise<{ story: Story; imageJobIds?: string[] }> {
    const { onProgress, signal } = options;

    // Convert audio blob to base64 for server action
    // Use dynamic import to avoid bundling in server code
    const blobUtils = await import('../../utils/blobUtils');
    const audioBlobBase64 = await blobUtils.blobToBase64(input.audioBlob);

    // Update progress
    onProgress?.('Analyzing audio and generating story structure...', 10);

    // Call server action
    const actionResult = await generateVideoFromAudioAction({
      audioBlobBase64,
      audioBase64: input.audioBase64,
      mimeType: input.mimeType,
      styleId: input.styleId,
      context: input.context,
    });

    // Check for errors
    if (!actionResult.success || actionResult.error) {
      // Use error details if available for better error messages
      const errorMessage = actionResult.errorDetails
        ? mapServerErrorToClientMessage({
            message: actionResult.error || 'Story generation failed',
            code: actionResult.errorDetails.code,
            recoverable: actionResult.errorDetails.recoverable,
          })
        : actionResult.error || 'Story generation failed';
      throw new Error(errorMessage);
    }

    if (!actionResult.story) {
      throw new Error('Invalid response from server: story structure missing');
    }

    // Update progress
    if (actionResult.imageJobIds && actionResult.imageJobIds.length > 0) {
      onProgress?.(
        `Generated ${actionResult.imageJobIds.length} images...`,
        this.config.progressStages.imageGeneration
      );
    } else {
      onProgress?.('Story and images generated', this.config.progressStages.imageGeneration);
    }

    return {
      story: actionResult.story,
      imageJobIds: actionResult.imageJobIds,
    };
  }

  /**
   * Render video from story (client-side phase)
   * Uses VideoExportService to render video
   * 
   * @param story - Story with images
   * @param options - Video export service instance or options
   * @returns Video export result
   */
  private async renderVideo(
    story: Story,
    options: {
      videoExportService?: VideoExportService;
      videoExportOptions?: VideoExportServiceOptions;
    }
  ): Promise<{
    videoBlob: Blob;
    videoUrl: string;
    metadata: {
      thumbnail: Blob;
      duration: number;
    };
  }> {
    // Use provided service or create temporary one
    const videoService = options.videoExportService || createVideoExportService(options.videoExportOptions || {});
    const shouldCleanup = !options.videoExportService; // Only cleanup if we created it
    
    try {
      const result = await videoService.exportStory(story);
      return {
        videoBlob: result.videoBlob,
        videoUrl: result.videoUrl,
        metadata: result.metadata,
      };
    } finally {
      // Cleanup only if we created the service
      if (shouldCleanup) {
        videoService.cleanup();
      }
    }
  }
}

/**
 * Create a video generation coordinator instance
 * 
 * @returns Video generation coordinator
 */
export function createVideoGenerationCoordinator(): VideoGenerationCoordinator {
  return new VideoGenerationCoordinator();
}
