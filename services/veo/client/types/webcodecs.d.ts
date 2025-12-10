/**
 * WebCodecs API type definitions
 * Provides proper TypeScript types for WebCodecs APIs
 */

interface VideoDecoderInit {
  output: (frame: VideoFrame) => void;
  error: (error: Error) => void;
}

interface AudioEncoderInit {
  output: (chunk: EncodedAudioChunk, metadata?: EncodedAudioChunkMetadata) => void;
  error: (error: Error) => void;
}

interface VideoEncoderInit {
  output: (chunk: EncodedVideoChunk, metadata?: EncodedVideoChunkMetadata) => void;
  error: (error: Error) => void;
}

interface VideoDecoderConfig {
  codec: string;
  hardwareAcceleration?: 'prefer-hardware' | 'prefer-software' | 'no-preference';
  optimizeForLatency?: boolean;
}

interface AudioEncoderConfig {
  codec: string;
  numberOfChannels: number;
  sampleRate: number;
  bitrate: number;
}

interface VideoEncoderConfig {
  codec: string;
  width: number;
  height: number;
  bitrate: number;
  framerate: number;
}

interface AudioDataInit {
  format: 'f32-planar' | 's16-planar' | 'u8-planar';
  sampleRate: number;
  numberOfFrames: number;
  numberOfChannels: number;
  timestamp: number;
  data: Float32Array | Int16Array | Uint8Array;
}

interface VideoFrameInit {
  timestamp: number;
  duration?: number;
  alpha?: 'keep' | 'discard';
}

interface EncodedAudioChunkMetadata {
  decoderConfig?: {
    codec: string;
    sampleRate: number;
    numberOfChannels: number;
  };
}

interface EncodedVideoChunkMetadata {
  decoderConfig?: {
    codec: string;
    width: number;
    height: number;
  };
}

interface VideoEncoderEncodeOptions {
  keyFrame?: boolean;
}

declare class VideoDecoder {
  state: 'configured' | 'closed' | 'unconfigured';
  decodeQueueSize: number;
  
  constructor(init: VideoDecoderInit);
  configure(config: VideoDecoderConfig): void;
  decode(chunk: EncodedVideoChunk): void;
  flush(): Promise<void>;
  close(): void;
  reset(): void;
}

declare class VideoEncoder {
  state: 'configured' | 'closed' | 'unconfigured';
  encodeQueueSize: number;
  
  constructor(init: VideoEncoderInit);
  configure(config: VideoEncoderConfig): void;
  encode(frame: VideoFrame, options?: VideoEncoderEncodeOptions): void;
  flush(): Promise<void>;
  close(): void;
  reset(): void;
}

declare class AudioEncoder {
  state: 'configured' | 'closed' | 'unconfigured';
  encodeQueueSize: number;
  
  constructor(init: AudioEncoderInit);
  configure(config: AudioEncoderConfig): void;
  encode(data: AudioData): void;
  flush(): Promise<void>;
  close(): void;
  reset(): void;
}

declare class AudioData {
  constructor(init: AudioDataInit);
  format: 'f32-planar' | 's16-planar' | 'u8-planar';
  sampleRate: number;
  numberOfFrames: number;
  numberOfChannels: number;
  timestamp: number;
  close(): void;
}

declare class EncodedAudioChunk {
  readonly type: 'key' | 'delta';
  readonly timestamp: number;
  readonly byteLength: number;
  readonly duration?: number;
  copyTo(destination: BufferSource): void;
}

declare class EncodedVideoChunk {
  readonly type: 'key' | 'delta';
  readonly timestamp: number;
  readonly byteLength: number;
  readonly duration?: number;
  copyTo(destination: BufferSource): void;
}

interface VideoFrame extends ImageBitmap {
  readonly timestamp: number;
  readonly duration?: number;
  readonly codedWidth: number;
  readonly codedHeight: number;
  readonly visibleRect?: DOMRectReadOnly;
  readonly displayWidth: number;
  readonly displayHeight: number;
  readonly format?: VideoPixelFormat;
  readonly colorSpace?: VideoColorSpace;
  
  clone(): VideoFrame;
  close(): void;
}

declare const VideoFrame: {
  new(source: CanvasImageSource | VideoFrame, init?: VideoFrameInit): VideoFrame;
};

type VideoPixelFormat = 
  | 'I420'
  | 'I420A'
  | 'I422'
  | 'I444'
  | 'NV12'
  | 'RGBA'
  | 'RGBX'
  | 'BGRA'
  | 'BGRX';

interface VideoColorSpace {
  readonly primaries: VideoColorPrimaries;
  readonly transfer: VideoTransferCharacteristics;
  readonly matrix: VideoMatrixCoefficients;
  readonly fullRange: boolean;
}

type VideoColorPrimaries =
  | 'bt709'
  | 'bt470bg'
  | 'smpte170m'
  | 'bt2020'
  | 'smpte432';

type VideoTransferCharacteristics =
  | 'bt709'
  | 'smpte170m'
  | 'iec61966-2-1'
  | 'linear'
  | 'pq'
  | 'hlg';

type VideoMatrixCoefficients =
  | 'rgb'
  | 'bt709'
  | 'bt470bg'
  | 'smpte170m'
  | 'bt2020-ncl';

export {};
