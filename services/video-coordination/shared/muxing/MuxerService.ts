/**
 * Muxer Service
 * Unified muxer creation and management
 * Migrated from mp4-muxer to Mediabunny
 */

import {
  Output,
  Mp4OutputFormat,
  BufferTarget,
  EncodedVideoPacketSource,
  EncodedAudioPacketSource,
  EncodedPacket,
} from 'mediabunny';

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
  ): Promise<void>;

  /**
   * Get muxer instance for encoder manager
   */
  getMuxer(): {
    addVideoChunk: (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => Promise<void>;
    addAudioChunk: (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => Promise<void>;
  };

  /**
   * Finalize muxer and get output blob
   * @returns Final video blob
   */
  finalize(): Promise<Blob>;

  /**
   * Dispose muxer resources
   */
  dispose(): void;
}

/**
 * Muxer service implementation using Mediabunny
 */
export class MuxerService implements IMuxerService {
  private output: Output<Mp4OutputFormat, BufferTarget> | null = null;
  private target: BufferTarget | null = null;
  private videoSource: EncodedVideoPacketSource | null = null;
  private audioSource: EncodedAudioPacketSource | null = null;
  private isStarted = false;

  /**
   * Initialize muxer with video and audio configuration
   */
  async initialize(
    videoConfig: { width: number; height: number },
    audioConfig?: { numberOfChannels: number; sampleRate: number }
  ): Promise<void> {
    this.target = new BufferTarget();

    const format = new Mp4OutputFormat({
      fastStart: 'in-memory', // Enables fast start for streaming - keeps all chunks in memory until finalization
    });

    this.output = new Output({
      format,
      target: this.target,
    });

    // Create video packet source with H.264 codec
    this.videoSource = new EncodedVideoPacketSource('avc'); // H.264 codec
    if (this.output && this.videoSource) {
      this.output.addVideoTrack(this.videoSource, {
        rotation: 0,
        frameRate: 30, // Default frame rate, can be adjusted if needed
      });
    }

    // Create audio packet source if audio config is provided
    if (audioConfig && this.output) {
      this.audioSource = new EncodedAudioPacketSource('aac'); // AAC codec
      if (this.audioSource) {
        this.output.addAudioTrack(this.audioSource);
      }
    }

    // Start the output process
    if (this.output) {
      await this.output.start();
      this.isStarted = true;
    }
  }

  /**
   * Get muxer instance for encoder manager
   */
  getMuxer(): {
    addVideoChunk: (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => Promise<void>;
    addAudioChunk: (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => Promise<void>;
  } {
    if (!this.output || !this.isStarted) {
      throw new Error('Muxer not initialized');
    }

    return {
      addVideoChunk: async (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => {
        if (!this.videoSource) {
          throw new Error('Video source not initialized');
        }
        const packet = EncodedPacket.fromEncodedChunk(chunk);
        await this.videoSource.add(packet, meta);
      },
      addAudioChunk: async (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => {
        if (!this.audioSource) {
          throw new Error('Audio source not initialized');
        }
        const packet = EncodedPacket.fromEncodedChunk(chunk);
        await this.audioSource.add(packet, meta);
      },
    };
  }

  /**
   * Finalize muxer and get output blob
   */
  async finalize(): Promise<Blob> {
    if (!this.output || !this.target) {
      throw new Error('Muxer not initialized');
    }

    await this.output.finalize();
    console.log('✅ Muxer finalized - video file ready');

    const buffer = this.target.buffer;
    if (!buffer) {
      throw new Error('Failed to get buffer from target');
    }
    return new Blob([buffer], { type: 'video/mp4' });
  }

  /**
   * Dispose muxer resources
   */
  dispose(): void {
    this.output = null;
    this.target = null;
    this.videoSource = null;
    this.audioSource = null;
    this.isStarted = false;
  }
}
