/**
 * Video frame extractor using MP4Box.js and WebCodecs VideoDecoder
 * Provides efficient frame extraction from MP4 videos using proper container parsing
 */

import type { AudioReplacementProgressCallback } from '../shared/types';
export { createVideoFrameExtractor, createDefaultVideoFrameExtractor } from './factories/videoFrameExtractorFactory';
export type { VideoFrameExtractorFactoryOptions } from './factories/videoFrameExtractorFactory';
import type {
  IVideoFrameExtractor,
  IMP4ParserService,
  IVideoTrackService,
  IVideoCodecService,
  IVideoDecoderManager,
  IProgressReporter,
} from './interfaces';
import type { MP4File, MP4Track, MP4Sample } from './types/mp4box';
import { VideoDecodingError, NoFramesExtractedError } from './errors/audioReplacementErrors';

/**
 * Video frame extraction result
 */
export interface VideoFrameExtractionResult {
  frames: VideoFrame[];
  width: number;
  height: number;
  duration: number;
  codec: string;
}

/**
 * Dependencies for VideoFrameExtractor
 */
export interface VideoFrameExtractorDependencies {
  mp4Parser: IMP4ParserService;
  videoTrackService: IVideoTrackService;
  codecService: IVideoCodecService;
  decoderManager: IVideoDecoderManager;
  progressReporter: IProgressReporter;
}

/**
 * Video frame extractor using MP4Box.js for proper MP4 parsing
 * and WebCodecs VideoDecoder for efficient frame decoding
 */
export class VideoFrameExtractor implements IVideoFrameExtractor {
  private mp4Parser: IMP4ParserService;
  private videoTrackService: IVideoTrackService;
  private codecService: IVideoCodecService;
  private decoderManager: IVideoDecoderManager;
  private progressReporter: IProgressReporter;

  private decoder: VideoDecoder | null = null;
  private frames: VideoFrame[] = [];
  private mp4File: MP4File | null = null;

  constructor(dependencies: VideoFrameExtractorDependencies) {
    this.mp4Parser = dependencies.mp4Parser;
    this.videoTrackService = dependencies.videoTrackService;
    this.codecService = dependencies.codecService;
    this.decoderManager = dependencies.decoderManager;
    this.progressReporter = dependencies.progressReporter;
  }

  /**
   * Extract frames from video blob using MP4Box and VideoDecoder
   */
  async extractFrames(
    videoBlob: Blob,
    onProgress?: AudioReplacementProgressCallback
  ): Promise<VideoFrameExtractionResult> {
    // Reset state
    this.frames = [];
    this.progressReporter.reset();

    // Update progress reporter callback if provided
    if (onProgress && this.progressReporter.setProgressCallback) {
      this.progressReporter.setProgressCallback(onProgress);
    }

    try {
      // Parse MP4 container
      this.mp4File = await this.mp4Parser.parseContainer(videoBlob);
      this.progressReporter.reportInitialization(0.5);

      // Get video track info
      const videoTrack = this.videoTrackService.getVideoTrack(this.mp4File);
      if (!videoTrack) {
        this.cleanup();
        throw new VideoDecodingError('No video track found in MP4 file');
      }

      // Extract metadata
      const codec = this.codecService.getCodecFromTrack(videoTrack);
      const { width, height } =
        this.videoTrackService.getVideoDimensions(videoTrack);
      const { duration, timescale } =
        this.videoTrackService.getVideoMetadata(this.mp4File);

      this.progressReporter.reportInitialization(1.0);

      // Setup VideoDecoder
      this.decoder = await this.decoderManager.createDecoder(
        codec,
        (frame: VideoFrame) => {
          this.frames.push(frame);
          this.progressReporter.reportDecodingByFrames(this.frames.length);
        }
      );

      // Decode video track
      await this.decodeVideoTrack(videoTrack, duration, timescale);

      // Flush decoder to process remaining frames
      if (this.decoder) {
        await this.decoderManager.flush(this.decoder);
      }

      if (this.frames.length === 0) {
        throw new NoFramesExtractedError();
      }

      return {
        frames: this.frames,
        width,
        height,
        duration: duration / timescale,
        codec,
      };
    } catch (error) {
      this.cleanup();
      if (
        error instanceof VideoDecodingError ||
        error instanceof NoFramesExtractedError
      ) {
        throw error;
      }
      throw new VideoDecodingError(
        `Failed to extract frames: ${
          error instanceof Error ? error.message : String(error)
        }`,
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }

  /**
   * Decode video track chunks
   */
  private async decodeVideoTrack(
    track: MP4Track,
    duration: number,
    timescale: number
  ): Promise<void> {
    if (!this.decoder || !this.mp4File) {
      throw new VideoDecodingError('VideoDecoder or MP4File not initialized');
    }

    try {
      const sampleIterator = this.mp4File.getSampleIterator(
        track.id,
        undefined,
        undefined
      );
      let samplesProcessed = 0;

      // Process samples using async iterator
      for await (const sample of sampleIterator) {
        // Create EncodedVideoChunk from sample data
        const chunk = new EncodedVideoChunk({
          type: sample.is_sync ? 'key' : 'delta',
          timestamp: (sample.dts / timescale) * 1_000_000, // Convert to microseconds
          duration: (sample.duration / timescale) * 1_000_000,
          data: sample.data,
        });

        // Decode chunk
        this.decoderManager.decodeChunk(this.decoder, chunk);

        samplesProcessed++;
        this.progressReporter.reportDecodingBySamples(samplesProcessed);

        // Handle backpressure
        if (this.decoderManager.needsBackpressure(this.decoder)) {
          await this.decoderManager.waitForBackpressure();
        }
      }
    } catch (error) {
      throw new VideoDecodingError(
        `Error decoding video track: ${
          error instanceof Error ? error.message : String(error)
        }`,
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    if (this.decoder) {
      this.decoderManager.close(this.decoder);
      this.decoder = null;
    }

    if (this.mp4File) {
      this.mp4File.stop();
      this.mp4File = null;
    }

    this.frames.forEach((frame) => frame.close());
    this.frames = [];
  }
}
