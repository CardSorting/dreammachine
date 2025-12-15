import { Story } from '../../../types';
import { VideoExportOrchestrator, VideoExportOptions } from '../orchestration/VideoExportOrchestrator';
import { DEFAULT_ENCODING_CONFIG } from '../core/VideoExportConfig';
import { prepareUploadMetadata, createUploadFormData, UploadMetadata } from '../upload/videoUploadPreparation';
import { uploadStoryVideoAction } from '../../../app/actions/videos';

export type ProgressCallback = (percent: number) => void;

export type PipelineState = 
  | 'idle'           // Initial state
  | 'preparing'      // Validating inputs, initializing
  | 'rendering'      // Generating video (with parallel metadata prep)
  | 'ready'          // Video ready, metadata ready, can download/upload
  | 'uploading'      // Uploading to server
  | 'completed'     // Upload successful
  | 'error';         // Error occurred

export interface PipelineResult {
  videoBlob: Blob;
  videoUrl: string;
  metadata: UploadMetadata;
}

export interface PipelineCallbacks {
  onProgress?: (percent: number) => void;
  onStateChange?: (state: PipelineState) => void;
}

export interface PipelineOptions extends VideoExportOptions {
  encodingConfig?: Partial<import('../core/VideoExportConfig').VideoEncodingConfig>;
}

/**
 * Video export pipeline orchestrator.
 * Manages the entire export flow with parallel metadata preparation.
 */
export class VideoExportPipeline {
  private state: PipelineState = 'idle';
  private abortController: AbortController | null = null;
  private callbacks: PipelineCallbacks;
  private result: PipelineResult | null = null;
  private orchestrator: VideoExportOrchestrator;
  private options: PipelineOptions;

  constructor(callbacks: PipelineCallbacks = {}, options: PipelineOptions = {}) {
    this.callbacks = callbacks;
    this.options = options;
    this.orchestrator = new VideoExportOrchestrator();
  }

  /**
   * Get current pipeline state
   */
  getState(): PipelineState {
    return this.state;
  }

  /**
   * Get export result (available after rendering completes)
   */
  getResult(): PipelineResult | null {
    return this.result;
  }

  /**
   * Start the export pipeline.
   * Renders video and prepares metadata in parallel.
   */
  async startExport(
    story: Story,
    signal?: AbortSignal
  ): Promise<PipelineResult> {
    if (this.state !== 'idle' && this.state !== 'error') {
      throw new Error(`Cannot start export from state: ${this.state}`);
    }

    this.abortController = new AbortController();
    const effectiveSignal = signal || this.abortController.signal;

    try {
      // Stage 1: Prepare
      this.setState('preparing');
      
      // Stage 2: Render video and prepare metadata in parallel
      this.setState('rendering');
      
      // Start rendering with progress callback using modern orchestrator
      const encodingConfig = this.options.encodingConfig || DEFAULT_ENCODING_CONFIG;
      const exportOptions: VideoExportOptions = {
        useFullVideo: this.options.useFullVideo,
      };
      
      const renderPromise = this.orchestrator.renderStoryToVideo(
        story,
        effectiveSignal,
        (percent) => {
          this.callbacks.onProgress?.(percent);
        },
        encodingConfig,
        exportOptions
      );

      // Wait for video blob first (metadata prep needs it)
      const videoBlob = await renderPromise;

      // Stage 3: Prepare metadata in parallel (thumbnail + duration)
      // This happens after video is ready, but we can still optimize
      // by doing both metadata tasks in parallel
      const metadata = await prepareUploadMetadata(videoBlob);

      // Create object URL for download
      const videoUrl = URL.createObjectURL(videoBlob);

      this.result = {
        videoBlob,
        videoUrl,
        metadata
      };

      this.setState('ready');
      return this.result;

    } catch (err: any) {
      if (effectiveSignal.aborted) {
        // Aborted, reset to idle
        this.setState('idle');
        throw new Error('Export aborted');
      } else {
        this.setState('error');
        throw err;
      }
    }
  }

  /**
   * Upload video to server.
   * Requires export to be in 'ready' state.
   */
  async uploadVideo(
    storyId: string,
    description?: string
  ): Promise<void> {
    if (this.state !== 'ready' || !this.result) {
      throw new Error('Video must be rendered before upload');
    }

    this.setState('uploading');

    try {
      // Create FormData with pre-prepared metadata
      const formData = createUploadFormData(
        this.result.videoBlob,
        this.result.metadata,
        description
      );

      // Upload to server
      const result = await uploadStoryVideoAction(storyId, formData);

      if (!result.success) {
        throw new Error(result.error || 'Upload failed');
      }

      this.setState('completed');
    } catch (err: any) {
      this.setState('error');
      throw err;
    }
  }

  /**
   * Cancel the export pipeline
   */
  cancel(): void {
    if (this.abortController) {
      this.abortController.abort();
    }
    this.setState('idle');
    this.result = null;
  }

  /**
   * Cleanup resources (revoke object URLs, etc.)
   */
  cleanup(): void {
    if (this.result?.videoUrl) {
      URL.revokeObjectURL(this.result.videoUrl);
    }
    this.result = null;
    this.setState('idle');
  }

  private setState(state: PipelineState): void {
    this.state = state;
    this.callbacks.onStateChange?.(state);
  }
}
