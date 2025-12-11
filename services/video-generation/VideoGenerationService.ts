/**
 * Video Generation Service
 * Generates videos directly from audio input without persisting story structure
 * 
 * Flow:
 * 1. Generate story structure in-memory from audio (using Gemini)
 * 2. Immediately export to video (using VideoExportService)
 * 3. Return video result
 */

import { Story } from '../../types';
// Use dynamic import for GeminiServiceFactory to avoid bundling server-only dependencies
import { createVideoExportService, VideoExportServiceOptions, VideoExportResult } from '../video-export';
import { getAudio, saveAudio } from '../storageService';

export interface VideoGenerationInput {
  audioBlob: Blob;
  audioBase64: string;
  mimeType: string;
  styleId?: string;
  context?: string;
}

export interface VideoGenerationResult {
  videoBlob: Blob;
  videoUrl: string;
  metadata: {
    thumbnail: Blob;
    duration: number;
  };
  story: Story; // In-memory story used for generation (not persisted)
}

export interface VideoGenerationOptions {
  /**
   * Progress callback for story generation phase
   */
  onStoryProgress?: (message: string, progress: number) => void;
  
  /**
   * Progress callback for video export phase
   */
  onVideoProgress?: (percent: number) => void;
  
  /**
   * State change callback for video export
   */
  onVideoStateChange?: (state: 'idle' | 'preparing' | 'rendering' | 'ready' | 'uploading' | 'completed' | 'error') => void;
  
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
   * Generate video from audio input
   * 
   * @param input - Audio input data
   * @param options - Generation options
   * @returns Video generation result
   */
  async generateVideoFromAudio(
    input: VideoGenerationInput,
    options: VideoGenerationOptions = {}
  ): Promise<VideoGenerationResult> {
    // Runtime check: This service should only be used server-side
    if (typeof window !== 'undefined') {
      throw new Error('VideoGenerationService can only be used server-side. Use server actions or API routes instead.');
    }

    const { onStoryProgress, onVideoProgress, onVideoStateChange, signal } = options;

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

      // Attach metadata to story (style, audio reference)
      if (input.styleId) {
        story.styleId = input.styleId;
      }

      // Save audio to IndexedDB for video export (video export expects audioId)
      onStoryProgress?.('Preparing audio for video generation...', 30);
      const audioId = `audio-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      await saveAudio(audioId, input.audioBlob);
      story.audioId = audioId;

      onStoryProgress?.('Story structure generated. Starting video generation...', 50);

      // Stage 2: Export story to video
      const videoExportOptions: VideoExportServiceOptions = {
        onProgress: onVideoProgress,
        onStateChange: onVideoStateChange,
        signal,
      };

      const videoService = createVideoExportService(videoExportOptions);
      
      try {
        const videoResult = await videoService.exportStory(story);

        // Extract metadata
        const metadata = {
          thumbnail: videoResult.metadata.thumbnail,
          duration: videoResult.metadata.duration,
        };

        return {
          videoBlob: videoResult.videoBlob,
          videoUrl: videoResult.videoUrl,
          metadata,
          story, // Return in-memory story for reference
        };
      } finally {
        // Cleanup video service resources
        videoService.cleanup();
      }
    } catch (error: any) {
      if (signal?.aborted || error.message?.includes('aborted')) {
        throw new Error('Video generation aborted');
      }
      throw new Error(`Video generation failed: ${error.message || 'Unknown error'}`);
    }
  }

  /**
   * Generate video from audio with existing audio ID
   * Useful when audio is already saved
   * 
   * @param audioId - Existing audio ID
   * @param audioBase64 - Base64 encoded audio
   * @param mimeType - Audio MIME type
   * @param options - Generation options
   * @returns Video generation result
   */
  async generateVideoFromAudioId(
    audioId: string,
    audioBase64: string,
    mimeType: string,
    styleId?: string,
    context?: string,
    options: VideoGenerationOptions = {}
  ): Promise<VideoGenerationResult> {
    // Get audio blob from storage
    const audioBlob = await getAudio(audioId);
    if (!audioBlob) {
      throw new Error('Audio not found');
    }

    return this.generateVideoFromAudio(
      {
        audioBlob,
        audioBase64,
        mimeType,
        styleId,
        context,
      },
      options
    );
  }
}

/**
 * Create a video generation service instance
 */
export function createVideoGenerationService(): VideoGenerationService {
  return new VideoGenerationService();
}

/**
 * Generate video from audio (convenience function)
 */
export async function generateVideoFromAudio(
  input: VideoGenerationInput,
  options: VideoGenerationOptions = {}
): Promise<VideoGenerationResult> {
  const service = createVideoGenerationService();
  return service.generateVideoFromAudio(input, options);
}
