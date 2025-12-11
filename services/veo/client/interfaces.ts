/**
 * Service interfaces for audio replacement operations
 * Defines contracts for all audio replacement services
 */

import type { AudioReplacementProgressCallback } from '../shared/types';
import type { EncoderManager } from '@/utils/encoderManager';
import type { VideoFrameService } from '../../video-export/video/VideoFrameService';
import type { AudioReplacementConfig } from './config/audioReplacementConfig';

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
    frameService: VideoFrameService,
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
 * Dependencies for audio replacement orchestrator
 */
export interface AudioReplacementDependencies {
  audioPrepService: import('../../video-export/core/interfaces').IAudioPreparationService;
  audioEncodingService: import('../../video-export/core/interfaces').IAudioEncodingService;
  videoFrameService: VideoFrameService;
  muxerService: import('../../video-export/core/interfaces').IMuxerService;
  codecDetectionService: IVideoCodecDetectionService;
  videoDecodingOrchestrator: IVideoDecodingOrchestrator;
  videoEncodingService: IVideoEncodingService;
  resourceManager: IResourceManager;
  config: AudioReplacementConfig;
}
