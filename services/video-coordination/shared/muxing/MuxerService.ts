/**
 * Muxer Service
 * Unified muxer creation and management
 */

import * as Mp4Muxer from 'mp4-muxer';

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

  /**
   * Dispose muxer resources
   */
  dispose(): void;
}

/**
 * Muxer service implementation
 */
export class MuxerService implements IMuxerService {
  private muxer: Mp4Muxer.Muxer<Mp4Muxer.ArrayBufferTarget> | null = null;
  private target: Mp4Muxer.ArrayBufferTarget | null = null;

  /**
   * Initialize muxer with video and audio configuration
   */
  initialize(
    videoConfig: { width: number; height: number },
    audioConfig?: { numberOfChannels: number; sampleRate: number }
  ): void {
    this.target = new Mp4Muxer.ArrayBufferTarget();

    this.muxer = new Mp4Muxer.Muxer({
      target: this.target,
      video: {
        codec: 'avc',
        width: videoConfig.width,
        height: videoConfig.height,
      },
      audio: audioConfig
        ? {
            codec: 'aac',
            numberOfChannels: audioConfig.numberOfChannels,
            sampleRate: audioConfig.sampleRate,
          }
        : undefined,
      fastStart: 'in-memory',
    });
  }

  /**
   * Get muxer instance for encoder manager
   */
  getMuxer(): {
    addVideoChunk: (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => void;
    addAudioChunk: (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => void;
  } {
    if (!this.muxer) {
      throw new Error('Muxer not initialized');
    }

    return {
      addVideoChunk: (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => {
        this.muxer!.addVideoChunk(chunk, meta);
      },
      addAudioChunk: (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => {
        this.muxer!.addAudioChunk(chunk, meta);
      },
    };
  }

  /**
   * Finalize muxer and get output blob
   */
  finalize(): Blob {
    if (!this.muxer || !this.target) {
      throw new Error('Muxer not initialized');
    }

    this.muxer.finalize();
    console.log('✅ Muxer finalized - video file ready');

    const buffer = this.target.buffer;
    return new Blob([buffer], { type: 'video/mp4' });
  }

  /**
   * Dispose muxer resources
   */
  dispose(): void {
    this.muxer = null;
    this.target = null;
  }
}
