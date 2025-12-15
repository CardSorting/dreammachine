/**
 * Encoder Manager
 * Unified encoder lifecycle management with proper error handling and resource cleanup
 * Follows best practices for WebCodecs API usage
 */

import { BackpressureHandler } from './BackpressureHandler';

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
 * Unified encoder manager for video and audio encoding
 * Provides consistent error handling, backpressure management, and resource cleanup
 */
export class EncoderManager {
  private videoEncoder: VideoEncoder | null = null;
  private audioEncoder: AudioEncoder | null = null;
  private backpressureHandler: BackpressureHandler;
  private audioErrorCount: number = 0;
  private isTestMode: boolean;
  private config: EncoderConfig;

  constructor(private options: EncoderManagerOptions) {
    this.isTestMode = options.isTestMode ?? false;
    this.config = options.config;
    this.backpressureHandler = new BackpressureHandler(this.isTestMode);
  }

  /**
   * Initialize and configure encoders
   */
  async initialize(): Promise<void> {
    // Validate WebCodecs support
    if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
      throw new Error('WebCodecs API not supported in this environment');
    }

    // Create and configure video encoder
    this.videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        if (!meta) {
          console.warn('VideoEncoder output called without metadata, skipping chunk');
          return;
        }
        // Fire-and-forget async operation (WebCodecs output callback is synchronous)
        this.options.muxer.addVideoChunk(chunk, meta).catch((error) => {
          console.error('Error adding video chunk to muxer:', error);
        });
      },
      error: (e) => {
        const error = e instanceof Error ? e : new Error(String(e));
        console.error('VideoEncoder error:', error);
        this.options.onVideoError?.(error);
      },
    });

    this.videoEncoder.configure({
      codec: this.config.video.codec,
      width: this.config.video.width,
      height: this.config.video.height,
      bitrate: this.config.video.bitrate,
      framerate: this.config.video.framerate,
    });

    // Create and configure audio encoder if audio config provided
    if (this.config.audio) {
      this.audioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          if (!meta) {
            console.warn('AudioEncoder output called without metadata, skipping chunk');
            return;
          }
          // Fire-and-forget async operation (WebCodecs output callback is synchronous)
          this.options.muxer.addAudioChunk(chunk, meta).catch((error) => {
            console.error('Error adding audio chunk to muxer:', error);
          });
        },
        error: (e) => {
          this.audioErrorCount++;
          const error = e instanceof Error ? e : new Error(String(e));
          
          // Only log first few errors to avoid spam
          if (this.audioErrorCount <= 3) {
            console.warn(`⚠️  AudioEncoder error (${this.audioErrorCount}):`, error.message);
          }
          
          this.options.onAudioError?.(error);
        },
      });

      this.audioEncoder.configure({
        codec: this.config.audio.codec,
        numberOfChannels: this.config.audio.numberOfChannels,
        sampleRate: this.config.audio.sampleRate,
        bitrate: this.config.audio.bitrate,
      });
    }
  }

  /**
   * Encode a video frame with backpressure handling
   */
  async encodeVideoFrame(
    frame: VideoFrame,
    options: { keyFrame?: boolean } = {}
  ): Promise<void> {
    if (!this.videoEncoder) {
      throw new Error('Video encoder not initialized');
    }

    if (this.videoEncoder.state !== 'configured') {
      throw new Error('Video encoder not configured');
    }

    // Handle backpressure before encoding
    await this.backpressureHandler.handle(this.videoEncoder);

    // Encode frame
    this.videoEncoder.encode(frame, { keyFrame: options.keyFrame ?? false });
  }

  /**
   * Encode audio data with backpressure handling
   */
  async encodeAudioData(audioData: AudioData): Promise<void> {
    if (!this.audioEncoder) {
      throw new Error('Audio encoder not initialized');
    }

    if (this.audioEncoder.state !== 'configured') {
      throw new Error('Audio encoder not configured');
    }

    // Handle backpressure (audio encoder may support encodeQueueSize)
    if ('encodeQueueSize' in this.audioEncoder && (this.audioEncoder as any).encodeQueueSize > 10) {
      await new Promise((r) => setTimeout(r, 5));
    }

    try {
      this.audioEncoder.encode(audioData);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.warn(`⚠️  Audio encoding error: ${errorMsg}`);
      // Don't throw - let encoding continue
    }
  }

  /**
   * Flush all encoders
   */
  async flush(): Promise<{ video: boolean; audio: boolean }> {
    const results = { video: false, audio: false };

    // Flush video encoder
    if (this.videoEncoder && this.videoEncoder.state === 'configured') {
      try {
        await this.videoEncoder.flush();
        results.video = true;
        console.log('✅ Video encoder flushed successfully');
      } catch (error) {
        console.error('Video encoder flush failed:', error);
      }
    }

    // Flush audio encoder if configured and errors are acceptable
    if (
      this.audioEncoder &&
      this.audioEncoder.state === 'configured' &&
      this.audioErrorCount <= 10
    ) {
      try {
        await this.audioEncoder.flush();
        results.audio = true;
        console.log('✅ Audio encoder flushed successfully');
      } catch (error) {
        console.warn('Audio encoder flush failed (continuing with video only):', error);
      }
    }

    return results;
  }

  /**
   * Get video encoder state
   */
  getVideoEncoderState(): string | null {
    return this.videoEncoder?.state ?? null;
  }

  /**
   * Get audio encoder state
   */
  getAudioEncoderState(): string | null {
    return this.audioEncoder?.state ?? null;
  }

  /**
   * Check if audio encoding is available and healthy
   */
  isAudioEncodingHealthy(): boolean {
    return (
      this.audioEncoder?.state === 'configured' &&
      this.audioErrorCount <= 10
    );
  }

  /**
   * Get audio error count
   */
  getAudioErrorCount(): number {
    return this.audioErrorCount;
  }

  /**
   * Reset audio error count (useful for retry scenarios)
   */
  resetAudioErrorCount(): void {
    this.audioErrorCount = 0;
  }

  /**
   * Cleanup all encoders and release resources
   */
  dispose(): void {
    if (this.videoEncoder && this.videoEncoder.state !== 'closed') {
      try {
        this.videoEncoder.close();
      } catch (error) {
        console.warn('Error closing video encoder:', error);
      }
      this.videoEncoder = null;
    }

    if (this.audioEncoder && this.audioEncoder.state !== 'closed') {
      try {
        this.audioEncoder.close();
      } catch (error) {
        console.warn('Error closing audio encoder:', error);
      }
      this.audioEncoder = null;
    }

    this.backpressureHandler.reset();
  }

  /**
   * Factory method: Create encoder manager with default video configuration
   */
  static createForVideo(
    muxer: {
      addVideoChunk: (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => Promise<void>;
      addAudioChunk: (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => Promise<void>;
    },
    videoConfig: {
      codec: string;
      width: number;
      height: number;
      bitrate: number;
      framerate: number;
    },
    options?: {
      isTestMode?: boolean;
      onVideoError?: (error: Error) => void;
      onAudioError?: (error: Error) => void;
    }
  ): EncoderManager {
    return new EncoderManager({
      config: {
        video: videoConfig,
      },
      muxer,
      isTestMode: options?.isTestMode,
      onVideoError: options?.onVideoError,
      onAudioError: options?.onAudioError,
    });
  }

  /**
   * Factory method: Create encoder manager with video and audio configuration
   */
  static createForVideoAndAudio(
    muxer: {
      addVideoChunk: (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => Promise<void>;
      addAudioChunk: (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => Promise<void>;
    },
    videoConfig: {
      codec: string;
      width: number;
      height: number;
      bitrate: number;
      framerate: number;
    },
    audioConfig: {
      codec: string;
      numberOfChannels: number;
      sampleRate: number;
      bitrate: number;
    },
    options?: {
      isTestMode?: boolean;
      onVideoError?: (error: Error) => void;
      onAudioError?: (error: Error) => void;
    }
  ): EncoderManager {
    return new EncoderManager({
      config: {
        video: videoConfig,
        audio: audioConfig,
      },
      muxer,
      isTestMode: options?.isTestMode,
      onVideoError: options?.onVideoError,
      onAudioError: options?.onAudioError,
    });
  }
}
