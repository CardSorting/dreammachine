/**
 * Video Decoder Manager
 * Handles VideoDecoder lifecycle management, configuration, and decoding operations
 */

import type { IVideoDecoderManager } from '../interfaces';
import type { FrameExtractionConfig } from '../config/frameExtractionConfig';
import { VideoDecodingError } from '../errors/audioReplacementErrors';

/**
 * Video decoder manager implementation
 */
export class VideoDecoderManager implements IVideoDecoderManager {
  private config: FrameExtractionConfig;

  constructor(config: FrameExtractionConfig) {
    this.config = config;
  }

  /**
   * Create and configure a VideoDecoder
   */
  async createDecoder(
    codec: string,
    onFrame: (frame: VideoFrame) => void
  ): Promise<VideoDecoder> {
    return new Promise<VideoDecoder>((resolve, reject) => {
      const decoder = new VideoDecoder({
        output: (frame: VideoFrame) => {
          onFrame(frame);
        },
        error: (error: Error) => {
          reject(
            new VideoDecodingError(
              `VideoDecoder error: ${error.message}`,
              error
            )
          );
        },
      });

      try {
        decoder.configure({
          codec,
          hardwareAcceleration: this.config.decoder.hardwareAcceleration,
          optimizeForLatency: this.config.decoder.optimizeForLatency,
        });
        resolve(decoder);
      } catch (error) {
        reject(
          new VideoDecodingError(
            `Failed to configure VideoDecoder: ${
              error instanceof Error ? error.message : String(error)
            }`,
            error instanceof Error ? error : new Error(String(error))
          )
        );
      }
    });
  }

  /**
   * Decode a video chunk
   */
  decodeChunk(decoder: VideoDecoder, chunk: EncodedVideoChunk): void {
    if (decoder.state !== 'configured') {
      throw new VideoDecodingError(
        `VideoDecoder is not configured. Current state: ${decoder.state}`
      );
    }
    decoder.decode(chunk);
  }

  /**
   * Check if decoder needs backpressure handling
   */
  needsBackpressure(decoder: VideoDecoder): boolean {
    return decoder.decodeQueueSize > this.config.decoder.queueThreshold;
  }

  /**
   * Wait for backpressure to subside
   */
  async waitForBackpressure(): Promise<void> {
    return new Promise((resolve) =>
      setTimeout(resolve, this.config.decoder.backpressureDelayMs)
    );
  }

  /**
   * Flush decoder to process remaining frames
   */
  async flush(decoder: VideoDecoder): Promise<void> {
    if (decoder.state !== 'configured') {
      throw new VideoDecodingError(
        `Cannot flush VideoDecoder. Current state: ${decoder.state}`
      );
    }
    try {
      await decoder.flush();
    } catch (error) {
      throw new VideoDecodingError(
        `Failed to flush VideoDecoder: ${
          error instanceof Error ? error.message : String(error)
        }`,
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }

  /**
   * Close decoder and release resources
   */
  close(decoder: VideoDecoder): void {
    if (decoder.state !== 'closed') {
      decoder.close();
    }
  }
}
