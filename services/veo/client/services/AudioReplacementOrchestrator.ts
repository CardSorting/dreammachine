/**
 * Audio Replacement Orchestrator
 * Coordinates all services for audio replacement operations
 */

import type { IAudioReplacementOrchestrator } from '../interfaces';
import type { AudioReplacementDependencies } from '../interfaces';
import type { AudioReplacementProgressCallback } from '../../shared/types';
import { EncoderManager } from '@/services/video-coordination/shared/encoding/EncoderManager';
import {
  WebCodecsNotSupportedError,
  NoFramesExtractedError,
  EncoderFlushError,
  AudioReplacementError,
} from '../errors/audioReplacementErrors';
import { ProgressMapper } from '../utils/progressMapper';

/**
 * Audio replacement orchestrator implementation
 */
export class AudioReplacementOrchestrator
  implements IAudioReplacementOrchestrator
{
  private dependencies: AudioReplacementDependencies;
  private progressMapper: ProgressMapper;

  constructor(dependencies: AudioReplacementDependencies) {
    this.dependencies = dependencies;
    this.progressMapper = new ProgressMapper(dependencies.config);
  }

  /**
   * Check if WebCodecs API is available
   */
  private checkWebCodecsSupport(): void {
    if (typeof VideoDecoder === 'undefined' || typeof AudioEncoder === 'undefined') {
      throw new WebCodecsNotSupportedError();
    }
  }

  /**
   * Replace audio track in video
   */
  async replaceAudio(
    videoBlob: Blob,
    audioBlob: Blob,
    onProgress?: AudioReplacementProgressCallback
  ): Promise<Blob> {
    // Check WebCodecs support
    this.checkWebCodecsSupport();

    // Initialize progress
    if (onProgress) {
      onProgress(0);
    }

    // Register all resources for cleanup
    const resourceManager = this.dependencies.resourceManager;
    let encoderManager: EncoderManager | null = null;
    let frames: VideoFrame[] = [];

    try {
      // Phase 1: Prepare audio
      this.progressMapper.setPhaseStart('audioPrep', onProgress);
      const audioBuffer =
        await this.dependencies.audioPrepService.prepareAudio(audioBlob);
      this.progressMapper.setPhaseEnd('audioPrep', onProgress);

      // Phase 2: Detect codec and decode video
      this.progressMapper.setPhaseStart('videoDecode', onProgress);
      const codec =
        await this.dependencies.codecDetectionService.detectCodec(videoBlob);
      const extractionResult =
        await this.dependencies.videoDecodingOrchestrator.decodeVideoTrack(
          videoBlob,
          codec,
          onProgress
        );
      frames = extractionResult.frames;
      const { width, height } = extractionResult;

      if (frames.length === 0) {
        throw new NoFramesExtractedError();
      }
      this.progressMapper.setPhaseEnd('videoDecode', onProgress);

      // Register frames for cleanup
      frames.forEach((frame) => resourceManager.register(frame));

      // Phase 3: Setup muxer
      this.progressMapper.setPhaseStart('muxerSetup', onProgress);
      this.dependencies.muxerService.initialize(
        { width, height },
        {
          numberOfChannels: audioBuffer.numberOfChannels,
          sampleRate: audioBuffer.sampleRate,
        }
      );
      // Register muxer for cleanup (it has a dispose method)
      resourceManager.register({
        dispose: () => this.dependencies.muxerService.dispose(),
      });
      this.progressMapper.setPhaseEnd('muxerSetup', onProgress);

      // Phase 4: Create and initialize encoder manager
      encoderManager = EncoderManager.createForVideoAndAudio(
        this.dependencies.muxerService.getMuxer(),
        {
          codec: this.dependencies.config.video.codec,
          width,
          height,
          bitrate: this.dependencies.config.video.bitrate,
          framerate: this.dependencies.config.video.fps,
        },
        {
          codec: this.dependencies.config.audio.codec,
          numberOfChannels: audioBuffer.numberOfChannels,
          sampleRate: audioBuffer.sampleRate,
          bitrate: this.dependencies.config.audio.bitrate,
        },
        {
          onVideoError: (error) => console.error('VideoEncoder error:', error),
          onAudioError: (error) => console.error('AudioEncoder error:', error),
        }
      );

      resourceManager.register(encoderManager);
      await encoderManager.initialize();

      // Phase 5: Encode audio
      this.progressMapper.setPhaseStart('audioEncode', onProgress);
      const signal = new AbortController().signal;
      await this.dependencies.audioEncodingService.encodeAudio(
        audioBuffer,
        encoderManager,
        signal,
        this.progressMapper.createPhaseCallbackWithExternal(
          'audioEncode',
          onProgress
        )
      );
      this.progressMapper.setPhaseEnd('audioEncode', onProgress);

      // Phase 6: Encode video
      this.progressMapper.setPhaseStart('videoEncode', onProgress);
      await this.dependencies.videoEncodingService.encodeFrames(
        frames,
        encoderManager,
        this.dependencies.videoFrameService,
        this.dependencies.config.video.fps,
        this.progressMapper.createPhaseCallbackWithExternal(
          'videoEncode',
          onProgress
        )
      );
      this.progressMapper.setPhaseEnd('videoEncode', onProgress);

      // Phase 7: Flush encoders and finalize
      this.progressMapper.setPhaseStart('finalize', onProgress);
      const flushResults = await encoderManager.flush();
      if (!flushResults.audio) {
        console.warn('Audio encoder flush failed, continuing with video only');
      }
      if (!flushResults.video) {
        throw new EncoderFlushError('video', 'Video encoder flush failed');
      }

      const finalVideoBlob = this.dependencies.muxerService.finalize();
      this.progressMapper.setPhaseEnd('finalize', onProgress);

      // Clear resource manager (don't dispose - we're returning the blob)
      resourceManager.clear();

      return finalVideoBlob;
    } catch (error) {
      // Cleanup all resources on error
      resourceManager.dispose();

      // Re-throw with proper error type
      if (error instanceof AudioReplacementError) {
        throw error;
      }
      throw new AudioReplacementError(
        `Audio replacement failed: ${error instanceof Error ? error.message : String(error)}`,
        'AUDIO_REPLACEMENT_FAILED',
        error instanceof Error ? error : undefined
      );
    }
  }
}
