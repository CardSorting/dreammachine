/**
 * Video Processing Orchestrator
 * Coordinates all services to handle video processing workflows
 * Follows the Orchestrator pattern for complex multi-step processes
 */

/**
 * @deprecated Video processing has been removed
 */
type VideoProcessingJobData = never;

/**
 * @deprecated Video processing has been removed
 */
interface VideoProcessingJobResult {
  success: boolean;
  videoUrl?: string;
  error?: string;
  storyId?: string;
  pageNumber?: number;
}
import { VideoExtensionService } from './services/videoExtensionService';
import { VideoUploadService } from './services/videoUploadService';
import { VideoCacheService } from './services/videoCacheService';
import { VideoProgressService } from './services/progressService';
import { PROGRESS_CALCULATORS, PROGRESS_STAGES } from './config';

/**
 * Dependencies for the orchestrator
 * All dependencies are required - no optional parameters for modern code
 */
export interface VideoProcessingDependencies {
  readonly extensionService: VideoExtensionService;
  readonly uploadService: VideoUploadService;
  readonly cacheService: VideoCacheService;
}

/**
 * Video Processing Orchestrator
 * Coordinates the entire video processing workflow
 */
export class VideoProcessingOrchestrator {
  constructor(
    private readonly dependencies: VideoProcessingDependencies,
    private readonly progressService: VideoProgressService
  ) {}

  /**
   * Execute the video processing workflow based on job type
   * @deprecated Video processing has been removed
   */
  async execute(jobData: VideoProcessingJobData): Promise<VideoProcessingJobResult> {
    return {
      success: false,
      error: 'Video processing has been removed from this application',
    };
  }

  /**
   * Process extend video job
   * @deprecated
   */
  private async processExtendVideo(
    jobData: any
  ): Promise<VideoProcessingJobResult> {
    const { userId, input } = jobData;
    const { videoUri, extensionConfig, storyId, pageNumber } = input;

    try {
      // Stage 1: Start extension
      this.progressService.extending('Starting video extension...');

      const extensionCount = PROGRESS_CALCULATORS.extensionCount(
        extensionConfig.extensionSeconds
      );

      this.progressService.extending(
        `Extending video (${extensionCount} extensions)...`
      );

      // Stage 2: Extend video
      const extensionResult = await this.dependencies.extensionService.extendVideo(
        videoUri,
        extensionConfig,
        (progress: number) => {
          // Update progress: 20-80% range
          this.progressService.extendingProgress(
            PROGRESS_STAGES.EXTENDING.progress,
            progress,
            0.6, // 60% range (20-80%)
            `Extending video... ${Math.round(progress)}%`
          );
        }
      );

      // Stage 3: Upload video
      this.progressService.uploading('Uploading extended video...');

      const videoUrl = await this.dependencies.uploadService.uploadExtendedVideo(
        extensionResult.videoBlob,
        {
          storyId,
          userId,
          pageNumber,
        }
      );

      // Stage 4: Complete
      this.progressService.complete('Video extension complete!');

      return {
        success: true,
        videoUrl,
        storyId,
        pageNumber,
      };
    } catch (error) {
      return this.handleError(error, storyId, pageNumber);
    }
  }

  /**
   * Process replace audio job
   * @deprecated
   */
  private async processReplaceAudio(
    jobData: any
  ): Promise<VideoProcessingJobResult> {
    const { input } = jobData;
    const { storyId, pageNumber } = input;

    const errorMessage =
      'Audio replacement jobs must be processed client-side using WebCodecs. ' +
      'Please use the client-side audio replacement action instead.';

    console.error('Replace audio job failed:', errorMessage);

    return {
      success: false,
      error: errorMessage,
      storyId,
      pageNumber,
    };
  }

  /**
   * Process extend and replace audio job
   * @deprecated
   */
  private async processExtendAndReplaceAudio(
    jobData: any
  ): Promise<VideoProcessingJobResult> {
    const { userId, input } = jobData;
    const { videoUri, extensionConfig, storyId, pageNumber, audioId } = input;

    try {
      // Stage 1: Start extension
      this.progressService.extending('Starting video extension...');

      const extensionCount = PROGRESS_CALCULATORS.extensionCount(
        extensionConfig.extensionSeconds
      );

      this.progressService.extending(
        `Extending video (${extensionCount} extensions)...`
      );

      // Stage 2: Extend video
      const extensionResult = await this.dependencies.extensionService.extendVideo(
        videoUri,
        extensionConfig,
        (progress: number) => {
          // Update progress: 10-50% range
          this.progressService.extendingProgress(
            PROGRESS_STAGES.EXTENDING.progress,
            progress,
            0.4, // 40% range (10-50%)
            `Extending video... ${Math.round(progress)}%`
          );
        }
      );

      // Stage 3: Upload extended video
      this.progressService.uploading('Uploading extended video...');

      const videoUrl = await this.dependencies.uploadService.uploadExtendedVideo(
        extensionResult.videoBlob,
        {
          storyId,
          userId,
          pageNumber,
        }
      );

      // Stage 4: Cache the result
      this.dependencies.cacheService.cacheProcessedVideo(
        {
          videoUri: input.videoUri,
          audioId,
          extensionConfig,
        },
        {
          videoUrl,
          videoUri: extensionResult.finalVideoUri || videoUrl,
        }
      );

      // Stage 5: Complete
      this.progressService.complete(
        'Video extension complete. Audio replacement must be done client-side.'
      );

      return {
        success: true,
        videoUrl,
        storyId,
        pageNumber,
      };
    } catch (error) {
      return this.handleError(error, storyId, pageNumber);
    }
  }

  /**
   * Handle errors consistently with modern error handling
   */
  private handleError(
    error: unknown,
    storyId?: string,
    pageNumber?: number
  ): VideoProcessingJobResult {
    const errorMessage = this.extractErrorMessage(error);
    console.error('Video processing job failed:', error);

    return {
      success: false,
      error: errorMessage,
      storyId,
      pageNumber,
    };
  }

  /**
   * Extract error message from unknown error type
   * Modern error handling pattern
   */
  private extractErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    if (error && typeof error === 'object' && 'message' in error) {
      return String(error.message);
    }
    return 'Unknown error occurred';
  }
}
