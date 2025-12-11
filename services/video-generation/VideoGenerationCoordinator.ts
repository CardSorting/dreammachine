/**
 * Video Generation Coordinator
 * Single entry point that coordinates entire video generation flow
 * Manages both server-side (Gemini + image generation) and client-side (video rendering) phases
 * 
 * @module services/video-generation/VideoGenerationCoordinator
 */

import type { Story } from '../../types';
import type { VideoGenerationInput, VideoGenerationResult, VideoGenerationOptions } from './types';
import type { VideoGenerationOrchestratorOptions } from './VideoGenerationOrchestrator';
import { VideoGenerationOrchestrator } from './VideoGenerationOrchestrator';
import { VideoGenerationProgressReporter, VideoGenerationStage } from './progress/VideoGenerationProgressReporter';
import { CallbackProgressReporter } from '../shared/progress/CallbackProgressReporter';
import { getVideoGenerationConfig } from './config/VideoGenerationConfig';
import { createVideoGenerationError, extractVideoGenerationErrorMessage } from '../shared/errors/VideoGenerationErrors';
import { generateVideoFromAudioAction } from '../../app/actions/video-generation';
import { saveAudio } from '../storageService';
import { generateAudioId } from '../../app/create/utils/storyGenerationUtils';
import { createVideoExportService, VideoExportServiceOptions } from '../video-export';
import { getStylePromptModifier } from '../../data/styles/registry';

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
   * Video export service options (client-side only)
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
   * @param input - Audio input data
   * @param options - Generation options
   * @returns Video generation result
   */
  async generateVideo(
    input: VideoGenerationInput,
    options: VideoGenerationCoordinatorOptions = {}
  ): Promise<VideoGenerationResult> {
    const { onProgress, signal, useQueue = true, videoExportOptions } = options;

    // Validate client-side only
    if (typeof window === 'undefined') {
      throw new Error('VideoGenerationCoordinator.generateVideo can only be used client-side');
    }

    try {
      // Create progress callback
      const progressCallback = onProgress || (() => {});

      // Stage 1: Server-side phase (0-50%)
      progressCallback('Starting video generation...', 0);

      const serverResult = await this.generateStoryAndImages(input, {
        onProgress: (message, progress) => {
          // Map server progress (0-100%) to overall progress (0-50%)
          const overallProgress = (progress / 100) * this.config.progressStages.imageGeneration;
          progressCallback(message, overallProgress);
        },
        signal,
        useQueue,
      });

      if (!serverResult.story) {
        throw new Error('Story generation failed: no story returned');
      }

      const story = serverResult.story;

      // Stage 2: Save audio to IndexedDB (client-side)
      progressCallback('Preparing audio for video generation...', this.config.progressStages.imageGeneration);
      const audioId = generateAudioId();
      await saveAudio(audioId, input.audioBlob);
      story.audioId = audioId;

      // Stage 3: Client-side video rendering (50-100%)
      progressCallback('Starting video rendering...', this.config.progressStages.imageGeneration);

      const videoResult = await this.renderVideo(story, {
        ...videoExportOptions,
        onProgress: (percent) => {
          // Map video export progress (0-100%) to overall progress (50-100%)
          const videoRange = this.config.progressStages.videoRendering - this.config.progressStages.imageGeneration;
          const overallProgress = this.config.progressStages.imageGeneration + (percent / 100) * videoRange;
          progressCallback('Rendering video...', overallProgress);
        },
        signal,
      });

      progressCallback('Video generation complete!', 100);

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

      const videoError = createVideoGenerationError(error, 'video');
      throw videoError;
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
      throw new Error(actionResult.error || 'Story generation failed');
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
   * @param options - Video export options
   * @returns Video export result
   */
  private async renderVideo(
    story: Story,
    options: VideoExportServiceOptions
  ): Promise<{
    videoBlob: Blob;
    videoUrl: string;
    metadata: {
      thumbnail: Blob;
      duration: number;
    };
  }> {
    const videoService = createVideoExportService(options);
    const result = await videoService.exportStory(story);

    return {
      videoBlob: result.videoBlob,
      videoUrl: result.videoUrl,
      metadata: result.metadata,
    };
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
