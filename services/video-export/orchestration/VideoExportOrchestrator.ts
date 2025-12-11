/**
 * Video Export Orchestrator
 * High-level orchestration replacing renderStoryToVideo monolithic function
 * Coordinates all services in correct order with proper error handling
 */

import { Story, WordTiming } from '../../../types';
import { getAudio } from '../../storageService';
import { extractAndSplitTranscriptAction } from '../../../app/actions/wordTiming';
import { getWordTimingsForPage } from '../../wordTiming/client/wordTimingClient';
import { ImageBufferService } from '../../imageBufferService';
import { VideoResourceCoordinator } from '../../videoResourceCoordinator';
import { UnifiedProgressManager } from '../../video-coordination/progress/UnifiedProgressManager';
import { CanvasPool } from '../resources/ResourcePool';
import { VideoEncodingConfig, createConfig, DEFAULT_ENCODING_CONFIG } from '../core/VideoExportConfig';
import { VideoExportContext, ProgressCallback } from '../core/VideoExportContext';
import type { 
  IAudioPreparationService,
  IAudioEncodingService,
  IVideoFrameService,
  IMuxerService,
  IResourceManager,
  IEncoderManager,
} from '../../video-coordination';
import { 
  createVideoCoordinationService,
} from '../../video-coordination';
import { VideoRenderingService } from '../video/VideoRenderingService';
import { VideoEncodingService } from '../video/VideoEncodingService';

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
   */
  async renderStoryToVideo(
    story: Story,
    signal: AbortSignal,
    onProgress: ProgressCallback,
    config: Partial<VideoEncodingConfig> = {}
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

      // 2. Prepare Audio
      const audioBuffer = await this.audioPrepService.prepareAudio(audioBlob);
      const audioDuration = audioBuffer.duration;

      // 3. Extract word timings and prepare story
      const storyWithTimings = await this.prepareStoryWithTimings(
        story,
        audioBlob,
        audioDuration,
        context.isTestMode
      );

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
      this.muxerService.initialize(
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

      // 10. Calculate total frames
      const duration = audioBuffer.duration;
      const totalFrames = context.isTestMode
        ? 2 // Only 2 frames in test mode
        : Math.min(Math.ceil(duration * validatedConfig.fps), 60); // Limit for mock videos

      console.log(
        `🎬 Rendering ${totalFrames} frames (${(totalFrames / validatedConfig.fps).toFixed(1)}s at ${validatedConfig.fps}fps)`
      );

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

      const videoBlob = this.muxerService.finalize();
      progressManager.complete();

      return videoBlob;
    } finally {
      // Cleanup all resources
      this.resourceManager.dispose();
      this.renderingService.dispose();
    }
  }

  /**
   * Prepare story with word timings
   * Ensures every page has word timings, falling back to estimated timings if Deepgram fails
   */
  private async prepareStoryWithTimings(
    story: Story,
    audioBlob: Blob,
    audioDuration: number,
    isTestMode: boolean
  ): Promise<Story> {
    let pageSegments: Array<{ transcript: string; wordTimings: WordTiming[] }> | null = null;
    let usedDeepgram = false;

    if (!isTestMode) {
      try {
        console.log('[VideoExport] Attempting to extract word timings from audio using Deepgram...');
        const result = await extractAndSplitTranscriptAction(audioBlob, story, audioDuration);
        
        if (result.success && result.pages && result.pages.length > 0) {
          // Validate that we got meaningful word timings
          const totalWords = result.pages.reduce((sum, page) => sum + (page.wordTimings?.length || 0), 0);
          
          if (totalWords > 0) {
            pageSegments = result.pages.map((segment) => ({
              transcript: segment.transcript || '',
              wordTimings: segment.wordTimings.map((wt) => ({
                word: wt.word,
                startTime: wt.startTime,
                endTime: wt.endTime,
                confidence: wt.confidence,
              })),
            }));
            usedDeepgram = true;
            console.log(`[VideoExport] Successfully extracted word timings from Deepgram: ${totalWords} words across ${result.pages.length} pages`);
          } else {
            console.warn('[VideoExport] Deepgram returned empty word timings. Falling back to estimated timings.');
          }
        } else {
          console.warn('[VideoExport] Deepgram extraction failed or returned no pages:', result.error || 'Unknown error');
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.warn('[VideoExport] Could not extract audio transcript from Deepgram, will use estimated timings:', errorMessage);
      }
    } else {
      console.log('[VideoExport] Test mode: skipping Deepgram extraction');
    }

    const storyWithTimings = { ...story };

    if (pageSegments && pageSegments.length > 0) {
      // Use extracted word timings from audio
      storyWithTimings.pages = story.pages.map((page, index) => {
        const segment = pageSegments![index];
        
        // If no segment for this page, fall back to estimated timings
        if (!segment || !segment.wordTimings || segment.wordTimings.length === 0) {
          console.warn(`[VideoExport] Page ${index} has no Deepgram timings, using estimated timings`);
          
          const pageStartTime = page.startTime || 0;
          const nextPageStartTime =
            index + 1 < story.pages.length
              ? story.pages[index + 1].startTime ?? audioDuration
              : audioDuration;

          const estimatedTimings = getWordTimingsForPage(page, nextPageStartTime);
          
          // Generate transcript from estimated word timings or use narration
          const transcript = page.transcript || (estimatedTimings.length > 0
            ? estimatedTimings.map(wt => wt.word).join(' ')
            : page.narration || '');

          return {
            ...page,
            wordTimings: estimatedTimings,
            transcript: transcript,
          };
        }
        
        // Use Deepgram timings, but prefer existing if they exist (for manual overrides)
        const wordTimings =
          page.wordTimings && page.wordTimings.length > 0
            ? page.wordTimings
            : segment.wordTimings;

        // Ensure transcript is set - generate from word timings if missing
        let transcript = segment.transcript || page.transcript;
        if (!transcript && wordTimings.length > 0) {
          transcript = wordTimings.map(wt => wt.word).join(' ');
        }
        // Final fallback to narration if still no transcript
        if (!transcript) {
          transcript = page.narration || '';
        }

        return {
          ...page,
          transcript: transcript,
          wordTimings: wordTimings,
        };
      });
    } else {
      // Fallback: Estimate word timings using client-side utilities
      console.log('[VideoExport] Using estimated word timings (Deepgram not available or failed)');
      
      storyWithTimings.pages = story.pages.map((page, index) => {
        // Always ensure word timings exist
        if (!page.wordTimings || page.wordTimings.length === 0) {
          const pageStartTime = page.startTime || 0;
          const nextPageStartTime =
            index + 1 < story.pages.length
              ? story.pages[index + 1].startTime ?? audioDuration
              : audioDuration;

          const estimatedTimings = getWordTimingsForPage(page, nextPageStartTime);
          
          // Generate transcript from estimated word timings or use narration
          const transcript = page.transcript || (estimatedTimings.length > 0
            ? estimatedTimings.map(wt => wt.word).join(' ')
            : page.narration || '');

          return {
            ...page,
            wordTimings: estimatedTimings,
            transcript: transcript,
          };
        }
        
        // Ensure transcript exists even if word timings are already present
        const transcript = page.transcript || (page.wordTimings && page.wordTimings.length > 0
          ? page.wordTimings.map(wt => wt.word).join(' ')
          : page.narration || '');

        return {
          ...page,
          transcript: transcript,
        };
      });
    }

    // Validate that all pages have word timings
    const pagesWithoutTimings = storyWithTimings.pages.filter(
      page => !page.wordTimings || page.wordTimings.length === 0
    );
    
    if (pagesWithoutTimings.length > 0) {
      console.error(`[VideoExport] WARNING: ${pagesWithoutTimings.length} pages still have no word timings after processing!`);
      // Generate timings for any remaining pages without them
      storyWithTimings.pages = storyWithTimings.pages.map((page, index) => {
        if (!page.wordTimings || page.wordTimings.length === 0) {
          const pageStartTime = page.startTime || 0;
          const nextPageStartTime =
            index + 1 < story.pages.length
              ? story.pages[index + 1].startTime ?? audioDuration
              : audioDuration;

          const estimatedTimings = getWordTimingsForPage(page, nextPageStartTime);
          const transcript = page.transcript || page.narration || '';
          
          return {
            ...page,
            wordTimings: estimatedTimings,
            transcript: transcript,
          };
        }
        return page;
      });
    }

    // Final validation and logging
    const totalWords = storyWithTimings.pages.reduce((sum, page) => sum + (page.wordTimings?.length || 0), 0);
    const pagesWithTimings = storyWithTimings.pages.filter(page => page.wordTimings && page.wordTimings.length > 0).length;
    
    console.log(`[VideoExport] Word timing preparation complete:`, {
      source: usedDeepgram ? 'Deepgram' : 'Estimated',
      totalWords,
      pagesWithTimings: `${pagesWithTimings}/${storyWithTimings.pages.length}`,
      totalPages: storyWithTimings.pages.length
    });

    return storyWithTimings;
  }
}
