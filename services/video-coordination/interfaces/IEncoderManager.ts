/**
 * Encoder Manager Interface
 */

export interface EncoderConfig {
  video: {
    codec: string;
    width: number;
    height: number;
    bitrate: number;
    framerate: number;
  };
  audio?: {
    codec: string;
    numberOfChannels: number;
    sampleRate: number;
    bitrate: number;
  };
}

export interface EncoderManagerOptions {
  config: EncoderConfig;
  muxer: {
    addVideoChunk: (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => Promise<void>;
    addAudioChunk: (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => Promise<void>;
  };
  isTestMode?: boolean;
  onVideoError?: (error: Error) => void;
  onAudioError?: (error: Error) => void;
}

/**
 * Encoder manager interface
 */
export interface IEncoderManager {
  /**
   * Initialize and configure encoders
   */
  initialize(): Promise<void>;

  /**
   * Encode a video frame with backpressure handling
   */
  encodeVideoFrame(
    frame: VideoFrame,
    options?: { keyFrame?: boolean }
  ): Promise<void>;

  /**
   * Encode audio data with backpressure handling
   */
  encodeAudioData(audioData: AudioData): Promise<void>;

  /**
   * Flush all encoders
   */
  flush(): Promise<{ video: boolean; audio: boolean }>;

  /**
   * Get video encoder state
   */
  getVideoEncoderState(): string | null;

  /**
   * Get audio encoder state
   */
  getAudioEncoderState(): string | null;

  /**
   * Check if audio encoding is available and healthy
   */
  isAudioEncodingHealthy(): boolean;

  /**
   * Get audio error count
   */
  getAudioErrorCount(): number;

  /**
   * Reset audio error count
   */
  resetAudioErrorCount(): void;

  /**
   * Cleanup all encoders and release resources
   */
  dispose(): void;
}
