/**
 * MP4Muxer type definitions
 * Provides proper TypeScript types for mp4-muxer library
 */

export interface MuxerOptions {
  target: ArrayBufferTarget | StreamTarget;
  video?: {
    codec: 'avc' | 'hev' | 'vp9' | 'av1';
    width: number;
    height: number;
    rotation?: number;
  };
  audio?: {
    codec: 'aac' | 'mp3';
    numberOfChannels: number;
    sampleRate: number;
  };
  fastStart?: 'in-memory' | 'disabled';
  streaming?: boolean;
}

export interface VideoTrackMetadata {
  decoderConfig: {
    codec: string;
    codedWidth: number;
    codedHeight: number;
    description?: Uint8Array;
  };
  displayWidth?: number;
  displayHeight?: number;
}

export interface AudioTrackMetadata {
  decoderConfig: {
    codec: string;
    sampleRate: number;
    numberOfChannels: number;
    description?: Uint8Array;
  };
}

export class Muxer<T extends ArrayBufferTarget | StreamTarget = ArrayBufferTarget | StreamTarget> {
  constructor(options: MuxerOptions);
  addVideoChunk(chunk: EncodedVideoChunk, metadata: VideoTrackMetadata): void;
  addAudioChunk(chunk: EncodedAudioChunk, metadata: AudioTrackMetadata): void;
  finalize(): void;
  readonly target: T;
}

export class ArrayBufferTarget {
  buffer: ArrayBuffer;
}

export interface StreamTarget {
  onSegment: (segment: Uint8Array, metadata: { offset: number }) => void;
  onHeader?: (header: Uint8Array) => void;
}

declare module 'mp4-muxer' {
  export { Muxer, ArrayBufferTarget };
  export type { MuxerOptions, VideoTrackMetadata, AudioTrackMetadata, StreamTarget };
}
