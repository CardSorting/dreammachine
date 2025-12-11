/**
 * Service Interfaces
 * Defines contracts for all video export services
 */

import { Story } from '../../../types';
import type { EncoderManager } from '../../video-coordination/shared/encoding/EncoderManager';
import type { VideoEncodingConfig } from './VideoExportConfig';

/**
 * Audio preparation service interface
 */
export interface IAudioPreparationService {
  /**
   * Prepare audio for encoding
   * @param audioBlob - Audio blob to decode
   * @returns Decoded audio buffer with fallback handling
   */
  prepareAudio(audioBlob: Blob): Promise<AudioBuffer>;
}

/**
 * Audio encoding service interface
 */
export interface IAudioEncodingService {
  /**
   * Encode audio track
   * @param audioBuffer - Audio buffer to encode
   * @param encoderManager - Encoder manager instance
   * @param signal - Abort signal
   * @param onProgress - Progress callback (0-1)
   * @returns Success status and error count
   */
  encodeAudio(
    audioBuffer: AudioBuffer,
    encoderManager: EncoderManager,
    signal: AbortSignal,
    onProgress?: (progress: number) => void
  ): Promise<{ success: boolean; errorCount: number }>;
}

/**
 * Video frame service interface
 */
export interface IVideoFrameService {
  /**
   * Create a VideoFrame from a canvas
   * @param canvas - Canvas element
   * @param timestamp - Timestamp in microseconds
   * @returns VideoFrame instance
   */
  createFrameFromCanvas(
    canvas: HTMLCanvasElement,
    timestamp: number
  ): Promise<VideoFrame>;

  /**
   * Validate canvas content
   * @param imageData - Image data to validate
   * @param frameIndex - Frame index
   * @param isTestMode - Whether in test mode
   * @returns Validation result
   */
  validateCanvasContent(
    imageData: ImageData,
    frameIndex: number,
    isTestMode: boolean
  ): boolean;
}

/**
 * Video rendering service interface
 */
export interface IVideoRenderingService {
  /**
   * Render a frame to canvas
   * @param ctx - Canvas rendering context
   * @param story - Story data
   * @param timeInSeconds - Current time in seconds
   * @param currentImage - Current page image
   * @param nextImage - Next page image (for transitions)
   * @param renderer - Optional pre-created renderer
   */
  renderFrame(
    ctx: CanvasRenderingContext2D,
    story: Story,
    timeInSeconds: number,
    currentImage: HTMLImageElement | null,
    nextImage: HTMLImageElement | null,
    renderer?: any
  ): Promise<void>;
}

/**
 * Video encoding service interface
 */
export interface IVideoEncodingService {
  /**
   * Encode video frames
   * @param totalFrames - Total number of frames to encode
   * @param config - Encoding configuration
   * @param encoderManager - Encoder manager instance
   * @param signal - Abort signal
   * @param renderFrame - Function to render each frame
   * @param onProgress - Progress callback (0-1)
   */
  encodeFrames(
    totalFrames: number,
    config: VideoEncodingConfig,
    encoderManager: EncoderManager,
    signal: AbortSignal,
    renderFrame: (frameIndex: number, timeInSeconds: number) => Promise<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }>,
    onProgress?: (progress: number) => void
  ): Promise<void>;
}

/**
 * Muxer service interface
 */
export interface IMuxerService {
  /**
   * Initialize muxer with video and audio configuration
   * @param videoConfig - Video configuration
   * @param audioConfig - Audio configuration (optional)
   */
  initialize(
    videoConfig: { width: number; height: number },
    audioConfig?: { numberOfChannels: number; sampleRate: number }
  ): void;

  /**
   * Get muxer instance for encoder manager
   */
  getMuxer(): {
    addVideoChunk: (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => void;
    addAudioChunk: (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => void;
  };

  /**
   * Finalize muxer and get output blob
   * @returns Final video blob
   */
  finalize(): Blob;
}

/**
 * Resource manager interface
 */
export interface IResourceManager {
  /**
   * Register a resource for cleanup
   * @param resource - Resource with dispose method
   */
  register<T extends { dispose?: () => void; close?: () => void }>(resource: T): void;

  /**
   * Dispose all registered resources
   */
  dispose(): void;
}
