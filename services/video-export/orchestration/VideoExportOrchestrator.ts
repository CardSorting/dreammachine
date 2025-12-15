/**
 * Video Export Orchestrator
 * High-level orchestration replacing renderStoryToVideo monolithic function
 * Coordinates all services in correct order with proper error handling
 * 
 * MEMORY MANAGEMENT: Uses unified memory infrastructure for proper cleanup
 * after export to prevent OOM issues in the browser.
 * 
 * @module services/video-export/orchestration/VideoExportOrchestrator
 */

import { Story } from '../../../types';
import { getAudio } from '../../storageService';
import { ImageBufferService } from '../../imageBufferService/ImageBufferService';
import { VideoResourceCoordinator } from '../../videoResourceCoordinator';
import { UnifiedProgressManager } from '../../video-coordination/progress/UnifiedProgressManager';
import { CanvasPool } from '../resources/ResourcePool';
import { VideoEncodingConfig, createConfig, DEFAULT_ENCODING_CONFIG } from '../core/VideoExportConfig';
import { VideoExportContext, ProgressCallback } from '../core/VideoExportContext';
import type { 
  IAudioPreparationService,
} from '../../video-coordination/shared/audio/AudioPreparationService';
import type {
  IAudioEncodingService,
} from '../../video-coordination/shared/audio/AudioEncodingService';
import type {
  IVideoFrameService,
} from '../../video-coordination/shared/video/VideoFrameService';
import type {
  IMuxerService,
} from '../../video-coordination/shared/muxing/MuxerService';
import type {
  IResourceManager,
} from '../../video-coordination/shared/resources/ResourceManager';
import type {
  EncoderManager,
} from '../../video-coordination/shared/encoding/EncoderManager';
import { 
  createVideoCoordinationService,
} from '../../video-coordination/VideoCoordinationService';
import { VideoRenderingService } from '../video/VideoRenderingService';
import { VideoEncodingService } from '../video/VideoEncodingService';
import { 
  getResourceCache,
  resetImageElementCache,
  resetBackpressureControllers,
} from '../../shared/memory';
import { createLogger } from '../../shared/logging';
import { 
  compressStoryWithHighVelocity,
  MAX_PAGES,
  TARGET_VIDEO_DURATION
} from '../core/timingCompression';
import { trimAudioBuffer } from '../../video-coordination/shared/audio/audioProcessing';

const logger = createLogger('VideoExportOrchestrator');

/**
 * Video export options
 */
export interface VideoExportOptions {
  /**
   * If true, processes the full video without trimming.
   * If false, trims to 40 seconds (previous behavior).
   * Default: true (full video)
   */
  useFullVideo?: boolean;
}

/**
 * Video export orchestrator
 */
export class VideoExportOrchestrator {
  private audioPrepService: IAudioPreparationService;
  private audioEncodingService: IAudioEncodingService;
  private frameService: IVideoFrameService;
  private renderingService: VideoRenderingService;
  private encodingService: VideoEncodingService;
  private muxerService: IMuxerService;
  private resourceManager: IResourceManager;

  private coordination = createVideoCoordinationService();

  constructor() {
    this.audioPrepService = this.coordination.getAudioPreparationService();
    this.audioEncodingService = this.coordination.getAudioEncodingService();
    this.frameService = this.coordination.getVideoFrameService();
    this.renderingService = new VideoRenderingService();
    this.encodingService = new VideoEncodingService(this.frameService);
    this.muxerService = this.coordination.getMuxerService();
    this.resourceManager = this.coordination.getResourceManager();
  }

  /**
   * Render story to video
   * 
   * @param story - Story to render
   * @param signal - Abort signal for cancellation
   * @param onProgress - Progress callback
   * @param config - Video encoding configuration
   * @param options - Export options (useFullVideo: true for full video, false for 40-second trimmed version)
   */
  async renderStoryToVideo(
    story: Story,
    signal: AbortSignal,
    onProgress: ProgressCallback,
    config: Partial<VideoEncodingConfig> = {},
    options: VideoExportOptions = {}
  ): Promise<Blob> {
    const validatedConfig = createConfig(config);
    const context = new VideoExportContext(onProgress, signal);
    const progressManager = new UnifiedProgressManager({
      onProgress,
      startPercent: 0,
      endPercent: 100,
    });

    // Register context for cleanup
    this.resourceManager.register(context);

    try {
      // 1. Validation & Setup
      if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
        throw new Error('WebCodecs API not supported.');
      }

      // Wait for fonts to be ready (if available)
      if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      if (!story.audioId) throw new Error('Audio ID missing.');
      const audioBlob = await getAudio(story.audioId);
      if (!audioBlob) throw new Error('Audio file not found.');

      progressManager.set(5);

      // 2. Prepare Audio - handle trimming based on options
      const useFullVideo = options.useFullVideo !== false; // Default to true
      let audioBuffer = await this.audioPrepService.prepareAudio(audioBlob);
      const originalAudioDuration = audioBuffer.duration;
      
      let targetDuration: number;
      
      if (useFullVideo) {
        // Full video mode - use entire audio duration
        targetDuration = audioBuffer.duration;
        logger.info('Processing full audio duration', { 
          duration: targetDuration 
        });
      } else {
        // Trimmed mode - trim to 40 seconds
        targetDuration = TARGET_VIDEO_DURATION;
        if (audioBuffer.duration > TARGET_VIDEO_DURATION) {
          audioBuffer = trimAudioBuffer(audioBuffer, TARGET_VIDEO_DURATION);
          logger.info('Audio trimmed to 40 seconds', { 
            originalDuration: originalAudioDuration,
            trimmedDuration: audioBuffer.duration 
          });
        } else {
          logger.info('Audio duration is within 40 seconds, no trimming needed', {
            duration: audioBuffer.duration
          });
        }
      }

      // 3. Compress story timings to match target duration with high-velocity transitions
      const storyWithTimings = compressStoryWithHighVelocity(story, targetDuration);

      progressManager.set(8);

      // 4. Initialize Image Buffer and Video Coordinator
      const imageBuffer = new ImageBufferService(storyWithTimings, true);
      const videoCoordinator = new VideoResourceCoordinator();
      this.resourceManager.register(videoCoordinator);

      if (!context.isTestMode) {
        try {
          // Add timeout to prevent hanging on video initialization issues
          // With Replicate's fast generation (~1s per image), 100 images with batching takes ~20-30s
          // Increased timeout slightly to account for network variability
          const INITIALIZATION_TIMEOUT_MS = 45000; // 45 seconds (increased from 30s for generation margin)
          const initPromise = videoCoordinator.initializeForStory(storyWithTimings, imageBuffer, signal);
          
          let timeoutId: ReturnType<typeof setTimeout> | null = null;
          const timeoutPromise = new Promise<never>((_, reject) => {
            timeoutId = setTimeout(() => {
              reject(new Error('Video resource initialization timed out - continuing with static images'));
            }, INITIALIZATION_TIMEOUT_MS);

            // Clear timeout if aborted
            signal.addEventListener('abort', () => {
              if (timeoutId) clearTimeout(timeoutId);
              reject(new Error('Export aborted'));
            });
          });

          try {
            await Promise.race([initPromise, timeoutPromise]);
          } finally {
            // Clear timeout if initialization completed successfully
            if (timeoutId) clearTimeout(timeoutId);
          }
        } catch (error) {
          // Don't log abort errors as they're expected
          if (!signal.aborted && !(error instanceof Error && error.message.includes('aborted'))) {
            console.error('Failed to initialize video resources:', error);
          }
          // Export continues with static image fallback
        }
      }

      progressManager.set(10);

      // 5. Initialize Rendering Service
      await this.renderingService.initialize(
        storyWithTimings,
        imageBuffer,
        videoCoordinator,
        context.isTestMode
      );

      // 6. Setup Muxer
      await this.muxerService.initialize(
        { width: validatedConfig.width, height: validatedConfig.height },
        audioBuffer && audioBuffer.numberOfChannels > 0 && audioBuffer.sampleRate > 0
          ? {
              numberOfChannels: audioBuffer.numberOfChannels,
              sampleRate: audioBuffer.sampleRate,
            }
          : undefined
      );
      this.resourceManager.register(this.muxerService);

      // 7. Setup Encoders - Use coordination service for centralized management
      const encoderManager = this.coordination.getEncoderManager({
        config: {
          video: {
            codec: validatedConfig.codec,
            width: validatedConfig.width,
            height: validatedConfig.height,
            bitrate: validatedConfig.videoBitrate,
            framerate: validatedConfig.fps,
          },
          audio:
            audioBuffer && audioBuffer.numberOfChannels > 0 && audioBuffer.sampleRate > 0
              ? {
                  codec: validatedConfig.audioCodec,
                  numberOfChannels: audioBuffer.numberOfChannels,
                  sampleRate: audioBuffer.sampleRate,
                  bitrate: validatedConfig.audioBitrate,
                }
              : undefined,
        },
        muxer: this.muxerService.getMuxer(),
        isTestMode: context.isTestMode,
        onVideoError: (error) => console.error('VideoEncoder error:', error),
        onAudioError: (error) => {
          // Errors are tracked internally by encoder manager
        },
      });
      this.resourceManager.register(encoderManager);

      await encoderManager.initialize();
      progressManager.set(8);

      // 8. Encode Audio Track
      if (!signal.aborted) {
        const audioProgressManager = new UnifiedProgressManager({
          onProgress: (progress) => {
            progressManager.set(8 + progress * 2);
          },
          startPercent: 0,
          endPercent: 1,
        });

        await this.audioEncodingService.encodeAudio(
          audioBuffer,
          encoderManager,
          signal,
          (progress) => audioProgressManager.update(progress)
        );
      }

      progressManager.set(10);

      // 9. Setup Canvas Pool
      const canvasPool = new CanvasPool(2);
      const { canvas, ctx } = canvasPool.acquire();
      this.resourceManager.register({
        dispose: () => {
          canvasPool.release(canvas);
          canvasPool.clear();
        },
      });

      // 10. Calculate total frames - use target duration
      const duration = audioBuffer.duration;
      const totalFrames = context.isTestMode
        ? 2 // Only 2 frames in test mode
        : Math.ceil(duration * validatedConfig.fps);

      const modeLabel = useFullVideo ? 'FULL VIDEO MODE' : 'TRIMMED MODE (40s)';
      console.log(
        `🚀 ${modeLabel}: Rendering ${totalFrames} frames (${(totalFrames / validatedConfig.fps).toFixed(1)}s at ${validatedConfig.fps}fps)`
      );
      const pageCount = storyWithTimings.pages.length;
      const visualsPerSecond = (pageCount / duration).toFixed(1);
      console.log(
        `⚡ Visual density: ${pageCount} pages in ${duration.toFixed(1)}s = ${visualsPerSecond} visuals/sec (max ${MAX_PAGES} pages)`
      );
      if (pageCount > MAX_PAGES) {
        console.warn(`⚠️  Story has ${story.pages.length} pages, limited to ${MAX_PAGES} to prevent overwhelming viewers`);
      }

      // 11. Video frame progress manager
      const videoProgressManager = new UnifiedProgressManager({
        onProgress: (progress) => {
          progressManager.set(10 + progress * 90);
        },
        startPercent: 0,
        endPercent: 1,
      });

      // 12. Encode Video Frames
      await this.encodingService.encodeFrames(
        totalFrames,
        validatedConfig,
        encoderManager,
        signal,
        async (frameIdx: number, timeInSeconds: number) => {
          // Get images for this frame
          const { currentImage, nextImage } = await this.renderingService.getFrameImages(
            timeInSeconds
          );

          // Render frame
          await this.renderingService.renderFrame(
            ctx,
            storyWithTimings,
            timeInSeconds,
            currentImage,
            nextImage
          );

          return { canvas, ctx };
        },
        (progress) => videoProgressManager.update(progress)
      );

      // 13. Flush & Finalize
      const flushResults = await encoderManager.flush();

      if (!flushResults.video) {
        throw new Error('Video encoder flush failed');
      }

      const videoBlob = await this.muxerService.finalize();
      progressManager.complete();

      return videoBlob;
    } finally {
      // Cleanup all resources to prevent memory leaks
      this.resourceManager.dispose();
      this.renderingService.dispose();
      
      // Clear all caches and backpressure controllers to free memory after video export
      // This is critical to prevent OOM on subsequent operations
      try {
        getResourceCache().clearAllResources();
        resetImageElementCache();
        resetBackpressureControllers();
        logger.info('Video export cleanup complete');
      } catch (e) {
        logger.warn('Cleanup encountered errors', { error: e });
      }
    }
  }

}
