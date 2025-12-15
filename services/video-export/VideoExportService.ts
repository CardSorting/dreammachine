/**
 * Video Export Service
 * Unified entry point for all video processing and export operations
 * Provides a clear, centralized execution flow for video export
 */

import { Story } from '../../types';
import { VideoExportPipeline, PipelineState, PipelineResult, PipelineCallbacks, PipelineOptions } from './pipeline/VideoExportPipeline';
import { VideoExportOrchestrator, VideoExportOptions } from './orchestration/VideoExportOrchestrator';
import { VideoEncodingConfig, DEFAULT_ENCODING_CONFIG, createConfig } from './core/VideoExportConfig';
import { VideoExportContext, ProgressCallback } from './core/VideoExportContext';
import { prepareUploadMetadata, createUploadFormData, UploadMetadata } from './upload/videoUploadPreparation';

/**
 * Video export service options
 */
export interface VideoExportServiceOptions extends VideoExportOptions {
  /**
   * Encoding configuration overrides
   */
  encodingConfig?: Partial<VideoEncodingConfig>;
  
  /**
   * Progress callback
   */
  onProgress?: ProgressCallback;
  
  /**
   * State change callback
   */
  onStateChange?: (state: PipelineState) => void;
  
  /**
   * Abort signal for cancellation
   */
  signal?: AbortSignal;
}

/**
 * Video export result
 */
export interface VideoExportResult {
  /**
   * Video blob
   */
  videoBlob: Blob;
  
  /**
   * Object URL for video (for download/preview)
   */
  videoUrl: string;
  
  /**
   * Upload metadata (thumbnail, duration, etc.)
   */
  metadata: UploadMetadata;
}

/**
 * Unified Video Export Service
 * Single entry point for all video export operations
 * 
 * Execution Flow:
 * 1. VideoExportService (this) - Public API
 * 2. VideoExportPipeline - State management & workflow
 * 3. VideoExportOrchestrator - Rendering orchestration
 * 4. VideoCoordinationService - Service coordination
 * 5. Individual Services - Audio, Video, Encoding, Muxing
 */
export class VideoExportService {
  private pipeline: VideoExportPipeline;
  private orchestrator: VideoExportOrchestrator;
  private options: VideoExportServiceOptions;

  constructor(options: VideoExportServiceOptions = {}) {
    this.options = options;
    this.orchestrator = new VideoExportOrchestrator();
    
    // Initialize pipeline with callbacks and options
    this.pipeline = new VideoExportPipeline(
      {
        onProgress: options.onProgress,
        onStateChange: options.onStateChange,
      },
      {
        useFullVideo: options.useFullVideo,
        encodingConfig: options.encodingConfig,
      }
    );
  }

  /**
   * Get current export state
   */
  getState(): PipelineState {
    return this.pipeline.getState();
  }

  /**
   * Get export result (available after export completes)
   */
  getResult(): VideoExportResult | null {
    const result = this.pipeline.getResult();
    if (!result) return null;
    
    return {
      videoBlob: result.videoBlob,
      videoUrl: result.videoUrl,
      metadata: result.metadata,
    };
  }

  /**
   * Export story to video
   * Main entry point for video export
   * 
   * @param story - Story to export
   * @returns Video export result with blob, URL, and metadata
   */
  async exportStory(story: Story): Promise<VideoExportResult> {
    const effectiveSignal = this.options.signal || new AbortController().signal;
    
    try {
      // Use pipeline for state management and workflow
      const result = await this.pipeline.startExport(story, effectiveSignal);
      
      return {
        videoBlob: result.videoBlob,
        videoUrl: result.videoUrl,
        metadata: result.metadata,
      };
    } catch (error: any) {
      if (error.message === 'Export aborted') {
        throw error;
      }
      throw new Error(`Video export failed: ${error.message || 'Unknown error'}`);
    }
  }

  /**
   * Upload video to server
   * Requires export to be completed first
   * 
   * @param storyId - Story ID to upload video for
   * @param description - Optional description
   */
  async uploadVideo(storyId: string, description?: string): Promise<void> {
    try {
      await this.pipeline.uploadVideo(storyId, description);
    } catch (error: any) {
      throw new Error(`Video upload failed: ${error.message || 'Unknown error'}`);
    }
  }

  /**
   * Cancel current export operation
   */
  cancel(): void {
    this.pipeline.cancel();
  }

  /**
   * Cleanup resources (revoke object URLs, etc.)
   */
  cleanup(): void {
    this.pipeline.cleanup();
  }

  /**
   * Direct export method (lower-level, bypasses pipeline state management)
   * Use this when you need more control over the export process
   * 
   * @param story - Story to export
   * @param config - Encoding configuration
   * @param onProgress - Progress callback
   * @param signal - Abort signal
   * @returns Video blob
   */
  async exportStoryDirect(
    story: Story,
    config: Partial<VideoEncodingConfig> = {},
    onProgress?: ProgressCallback,
    signal?: AbortSignal,
    options?: VideoExportOptions
  ): Promise<Blob> {
    const effectiveConfig = createConfig(config);
    const effectiveSignal = signal || this.options.signal || new AbortController().signal;
    const effectiveProgress = onProgress || this.options.onProgress || (() => {});
    const effectiveOptions: VideoExportOptions = {
      useFullVideo: options?.useFullVideo ?? this.options.useFullVideo,
    };

    return this.orchestrator.renderStoryToVideo(
      story,
      effectiveSignal,
      effectiveProgress,
      effectiveConfig,
      effectiveOptions
    );
  }

  /**
   * Prepare upload metadata from video blob
   * Utility method for preparing metadata separately
   * 
   * @param videoBlob - Video blob
   * @returns Upload metadata
   */
  async prepareMetadata(videoBlob: Blob): Promise<UploadMetadata> {
    return prepareUploadMetadata(videoBlob);
  }

  /**
   * Create upload form data
   * Utility method for creating form data separately
   * 
   * @param videoBlob - Video blob
   * @param metadata - Upload metadata
   * @param description - Optional description
   * @returns FormData ready for upload
   */
  createFormData(
    videoBlob: Blob,
    metadata: UploadMetadata,
    description?: string
  ): FormData {
    return createUploadFormData(videoBlob, metadata, description);
  }
}

/**
 * Create a video export service instance
 * Factory function for creating configured service instances
 * 
 * @param options - Service options
 * @returns VideoExportService instance
 */
export function createVideoExportService(
  options: VideoExportServiceOptions = {}
): VideoExportService {
  return new VideoExportService(options);
}

/**
 * Export story to video (convenience function)
 * Simple one-shot export function
 * 
 * @param story - Story to export
 * @param options - Export options
 * @returns Video export result
 */
export async function exportStoryToVideo(
  story: Story,
  options: VideoExportServiceOptions = {}
): Promise<VideoExportResult> {
  const service = createVideoExportService(options);
  try {
    return await service.exportStory(story);
  } finally {
    service.cleanup();
  }
}
