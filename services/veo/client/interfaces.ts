/**
 * Service interfaces for audio replacement operations
 * Defines contracts for all audio replacement services
 */

import type { AudioReplacementProgressCallback } from '../shared/types';
import type { EncoderManager } from '@/services/video-coordination/shared/encoding/EncoderManager';
import type { VideoFrameService } from '@/services/video-coordination/shared/video/VideoFrameService';
import type { AudioReplacementConfig } from './config/audioReplacementConfig';
import type { MP4File, MP4Track } from './types/mp4box';
import type { FrameExtractionConfig } from './config/frameExtractionConfig';

/**
 * Video codec detection service interface
 */
export interface IVideoCodecDetectionService {
  /**
   * Detect video codec from video blob
   * @param videoBlob - Video blob to analyze
   * @returns Detected codec string
   */
  detectCodec(videoBlob: Blob): Promise<string>;
}

/**
 * Video decoding orchestrator interface
 */
export interface IVideoDecodingOrchestrator {
  /**
   * Decode video track and extract frames
   * @param videoBlob - Video blob to decode
   * @param codec - Video codec string
   * @param onProgress - Optional progress callback
   * @returns Extracted frames and video metadata
   */
  decodeVideoTrack(
    videoBlob: Blob,
    codec: string,
    onProgress?: AudioReplacementProgressCallback
  ): Promise<{
    frames: VideoFrame[];
    width: number;
    height: number;
    duration: number;
  }>;
}

/**
 * Video encoding service interface
 */
export interface IVideoEncodingService {
  /**
   * Encode video frames
   * @param frames - Video frames to encode
   * @param encoderManager - Encoder manager instance
   * @param frameService - Video frame service
   * @param fps - Frames per second
   * @param onProgress - Optional progress callback (0-1)
   */
  encodeFrames(
    frames: VideoFrame[],
    encoderManager: EncoderManager,
    frameService: import('@/services/video-coordination/interfaces/IVideoFrame').IVideoFrameService,
    fps: number,
    onProgress?: (progress: number) => void
  ): Promise<void>;
}

/**
 * Resource manager interface
 */
export interface IResourceManager {
  /**
   * Register a resource for cleanup
   * @param resource - Resource with dispose or close method
   */
  register<T extends { dispose?: () => void; close?: () => void }>(
    resource: T
  ): void;

  /**
   * Dispose all registered resources
   */
  dispose(): void;

  /**
   * Clear all registered resources without disposing
   */
  clear(): void;
}

/**
 * Audio replacement orchestrator interface
 */
export interface IAudioReplacementOrchestrator {
  /**
   * Replace audio track in video
   * @param videoBlob - Original video blob
   * @param audioBlob - New audio blob
   * @param onProgress - Optional progress callback (0-100)
   * @returns New video blob with replaced audio
   */
  replaceAudio(
    videoBlob: Blob,
    audioBlob: Blob,
    onProgress?: AudioReplacementProgressCallback
  ): Promise<Blob>;
}

/**
 * MP4 parser service interface
 */
export interface IMP4ParserService {
  /**
   * Parse MP4 container from blob
   * @param videoBlob - Video blob to parse
   * @returns Parsed MP4 file
   */
  parseContainer(videoBlob: Blob): Promise<MP4File>;
}

/**
 * Video track service interface
 */
export interface IVideoTrackService {
  /**
   * Get video track from MP4 file
   * @param mp4File - Parsed MP4 file
   * @returns Video track or null if not found
   */
  getVideoTrack(mp4File: MP4File): MP4Track | null;

  /**
   * Get video dimensions from track
   * @param track - Video track
   * @returns Video dimensions
   */
  getVideoDimensions(track: MP4Track): { width: number; height: number };

  /**
   * Get video metadata from MP4 file
   * @param mp4File - Parsed MP4 file
   * @returns Video metadata (duration and timescale)
   */
  getVideoMetadata(mp4File: MP4File): { duration: number; timescale: number };
}

/**
 * Video codec service interface
 */
export interface IVideoCodecService {
  /**
   * Normalize codec string from MP4Box format to VideoDecoder format
   * @param codec - Codec string from MP4Box
   * @returns Normalized codec string
   */
  normalizeCodec(codec: string): string;

  /**
   * Get codec from track
   * @param track - Video track
   * @returns Normalized codec string
   */
  getCodecFromTrack(track: MP4Track): string;
}

/**
 * Video decoder manager interface
 */
export interface IVideoDecoderManager {
  /**
   * Create and configure a VideoDecoder
   * @param codec - Video codec string
   * @param onFrame - Callback for decoded frames
   * @returns Configured VideoDecoder
   */
  createDecoder(
    codec: string,
    onFrame: (frame: VideoFrame) => void
  ): Promise<VideoDecoder>;

  /**
   * Decode a video chunk
   * @param decoder - VideoDecoder instance
   * @param chunk - Encoded video chunk
   */
  decodeChunk(decoder: VideoDecoder, chunk: EncodedVideoChunk): void;

  /**
   * Check if decoder needs backpressure handling
   * @param decoder - VideoDecoder instance
   * @returns True if backpressure is needed
   */
  needsBackpressure(decoder: VideoDecoder): boolean;

  /**
   * Wait for backpressure to subside
   */
  waitForBackpressure(): Promise<void>;

  /**
   * Flush decoder to process remaining frames
   * @param decoder - VideoDecoder instance
   */
  flush(decoder: VideoDecoder): Promise<void>;

  /**
   * Close decoder and release resources
   * @param decoder - VideoDecoder instance
   */
  close(decoder: VideoDecoder): void;
}

/**
 * Progress reporter interface
 */
export interface IProgressReporter {
  /**
   * Report initialization progress
   * @param progress - Progress value (0-1)
   */
  reportInitialization(progress: number): void;

  /**
   * Report decoding progress based on frame count
   * @param frameCount - Current frame count
   * @param estimatedTotal - Estimated total frames (optional)
   */
  reportDecodingByFrames(frameCount: number, estimatedTotal?: number): void;

  /**
   * Report decoding progress based on sample count
   * @param sampleCount - Current sample count
   * @param estimatedTotal - Estimated total samples (optional)
   */
  reportDecodingBySamples(sampleCount: number, estimatedTotal?: number): void;

  /**
   * Reset progress reporting state
   */
  reset(): void;

  /**
   * Set or update the progress callback
   * @param onProgress - Progress callback (optional)
   */
  setProgressCallback?(onProgress?: AudioReplacementProgressCallback): void;
}

/**
 * Video frame extractor interface
 */
export interface IVideoFrameExtractor {
  /**
   * Extract frames from video blob
   * @param videoBlob - Video blob to extract frames from
   * @param onProgress - Optional progress callback
   * @returns Extracted frames and video metadata
   */
  extractFrames(
    videoBlob: Blob,
    onProgress?: AudioReplacementProgressCallback
  ): Promise<{
    frames: VideoFrame[];
    width: number;
    height: number;
    duration: number;
    codec: string;
  }>;

  /**
   * Cleanup resources
   */
  cleanup(): void;
}

/**
 * Dependencies for audio replacement orchestrator
 */
export interface AudioReplacementDependencies {
  audioPrepService: import('@/services/video-coordination/interfaces/IAudioPreparation').IAudioPreparationService;
  audioEncodingService: import('@/services/video-coordination/interfaces/IAudioEncoding').IAudioEncodingService;
  videoFrameService: import('@/services/video-coordination/interfaces/IVideoFrame').IVideoFrameService;
  muxerService: import('@/services/video-coordination/interfaces/IMuxer').IMuxerService;
  codecDetectionService: IVideoCodecDetectionService;
  videoDecodingOrchestrator: IVideoDecodingOrchestrator;
  videoEncodingService: IVideoEncodingService;
  resourceManager: IResourceManager;
  config: AudioReplacementConfig;
}
