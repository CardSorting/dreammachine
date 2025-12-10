/**
 * Video frame extractor using MP4Box.js
 * Provides efficient frame extraction from MP4 videos using proper container parsing
 */

import * as MP4Box from 'mp4box';
import type { AudioReplacementProgressCallback } from '../shared/types';

// MP4Box type definitions (since types may not be exported)
interface MP4File {
  onReady?: (info: MP4Info) => void;
  onError?: (module: string, message: string) => void;
  getInfo(): MP4Info | null;
  getSampleIterator(trackId: number, start?: number, end?: number): AsyncIterable<MP4Sample>;
  appendBuffer(buffer: ArrayBuffer & { fileStart?: number }): number;
  flush(): void;
  stop(): void;
}

interface MP4Info {
  duration: number;
  timescale: number;
  tracks: MP4Track[];
}

interface MP4Track {
  id: number;
  type: 'vide' | 'soun' | 'subp' | 'text';
  codec: string;
  track_width?: number;
  track_height?: number;
}

interface MP4Sample {
  data: Uint8Array;
  dts: number;
  duration: number;
  is_sync: boolean;
}

export interface VideoFrameExtractionResult {
  frames: VideoFrame[];
  width: number;
  height: number;
  duration: number;
  codec: string;
}

/**
 * Video frame extractor using MP4Box.js for proper MP4 parsing
 * and WebCodecs VideoDecoder for efficient frame decoding
 */
export class VideoFrameExtractor {
  private decoder: VideoDecoder | null = null;
  private frames: VideoFrame[] = [];
  private decoderConfigured = false;

  /**
   * Extract frames from video blob using MP4Box and VideoDecoder
   */
  async extractFrames(
    videoBlob: Blob,
    onProgress?: AudioReplacementProgressCallback
  ): Promise<VideoFrameExtractionResult> {
    this.frames = [];
    this.decoderConfigured = false;

    // Parse MP4 container
    const mp4File = await this.parseMP4Container(videoBlob);
    
    // Get video track info
    const videoTrack = this.getVideoTrack(mp4File);
    if (!videoTrack) {
      mp4File.stop();
      throw new Error('No video track found in MP4 file');
    }

    const codec = this.getCodecFromTrack(videoTrack);
    const { width, height } = this.getVideoDimensions(videoTrack);
    const info = mp4File.getInfo();
    if (!info) {
      mp4File.stop();
      throw new Error('Unable to get MP4 file info');
    }
    const duration = info.duration || 0;
    const timescale = info.timescale || 1000;

    if (onProgress) onProgress(5);

    // Setup VideoDecoder
    await this.setupDecoder(codec, onProgress);

    if (onProgress) onProgress(10);

    try {
      // Decode video track
      await this.decodeVideoTrack(mp4File, videoTrack, duration, timescale, onProgress);
    } finally {
      // Cleanup
      mp4File.stop();
      if (this.decoder) {
        this.decoder.close();
      }
    }

    return {
      frames: this.frames,
      width,
      height,
      duration: duration / timescale,
      codec,
    };
  }

  /**
   * Parse MP4 container using MP4Box
   */
  private async parseMP4Container(videoBlob: Blob): Promise<MP4File> {
    const arrayBuffer = await videoBlob.arrayBuffer();
    const mp4File = MP4Box.createFile() as unknown as MP4File;

    return new Promise<MP4File>((resolve, reject) => {
      mp4File.onError = (_module: string, message: string) => {
        reject(new Error(`MP4Box parse error: ${message}`));
      };

      mp4File.onReady = (_info: MP4Info) => {
        resolve(mp4File);
      };

      // Feed data to MP4Box
      const buffer = arrayBuffer as ArrayBuffer & { fileStart?: number };
      buffer.fileStart = 0;
      mp4File.appendBuffer(buffer);
      mp4File.flush();
    });
  }

  /**
   * Get video track from MP4 file
   */
  private getVideoTrack(mp4File: MP4File): MP4Track | null {
    const info = mp4File.getInfo();
    if (!info) return null;

    for (const track of info.tracks) {
      if (track.type === 'vide') {
        return track;
      }
    }
    return null;
  }

  /**
   * Extract codec string from track
   */
  private getCodecFromTrack(track: MP4Track): string {
    const codec = track.codec;
    
    // MP4Box returns codec like "avc1.42E01E" or "hev1.1.6.L93.B0"
    // We need to normalize it for VideoDecoder
    if (codec.startsWith('avc1')) {
      // H.264/AVC - extract profile and level
      return codec;
    } else if (codec.startsWith('hev1') || codec.startsWith('hvc1')) {
      // H.265/HEVC
      return codec;
    } else if (codec.startsWith('vp09')) {
      // VP9
      return codec;
    } else if (codec.startsWith('av01')) {
      // AV1
      return codec;
    }
    
    // Default to H.264 Baseline if unknown
    return 'avc1.42E01E';
  }

  /**
   * Get video dimensions from track
   */
  private getVideoDimensions(track: MP4Track): { width: number; height: number } {
    const width = track.track_width || 0;
    const height = track.track_height || 0;
    
    if (width === 0 || height === 0) {
      throw new Error('Unable to determine video dimensions');
    }
    
    return { width, height };
  }

  /**
   * Setup VideoDecoder with codec configuration
   */
  private async setupDecoder(codec: string, onProgress?: AudioReplacementProgressCallback): Promise<void> {
    return new Promise((resolve, reject) => {
      this.decoder = new VideoDecoder({
        output: (frame: VideoFrame) => {
          this.frames.push(frame);
          
          // Report progress based on frame count
          if (onProgress && this.frames.length % 30 === 0) {
            // Estimate progress (10-80% for decoding)
            const estimatedProgress = Math.min(80, 10 + (this.frames.length / 1000) * 70);
            onProgress(estimatedProgress);
          }
        },
        error: (error: Error) => {
          reject(new Error(`VideoDecoder error: ${error.message}`));
        },
      });

      try {
        this.decoder.configure({
          codec,
          hardwareAcceleration: 'prefer-hardware',
          optimizeForLatency: false,
        });
        this.decoderConfigured = true;
        resolve();
      } catch (error) {
        reject(new Error(`Failed to configure VideoDecoder: ${error instanceof Error ? error.message : String(error)}`));
      }
    });
  }

  /**
   * Decode video track chunks
   */
  private async decodeVideoTrack(
    mp4File: MP4File,
    track: MP4Track,
    duration: number,
    timescale: number,
    onProgress?: AudioReplacementProgressCallback
  ): Promise<void> {
    if (!this.decoder || !this.decoderConfigured) {
      throw new Error('VideoDecoder not configured');
    }

    try {
      const sampleIterator = mp4File.getSampleIterator(track.id, undefined, undefined);
      let samplesProcessed = 0;

      // Process samples using async iterator
      for await (const sample of sampleIterator) {
        // Create EncodedVideoChunk from sample data
        const chunk = new EncodedVideoChunk({
          type: sample.is_sync ? 'key' : 'delta',
          timestamp: (sample.dts / timescale) * 1_000_000, // Convert to microseconds
          duration: (sample.duration / timescale) * 1_000_000,
          data: sample.data,
        });

        // Decode chunk
        this.decoder.decode(chunk);

        samplesProcessed++;
        
        // Report progress periodically
        if (onProgress && samplesProcessed % 30 === 0) {
          const estimatedProgress = Math.min(80, 10 + (samplesProcessed / 1000) * 70);
          onProgress(estimatedProgress);
        }

        // Handle backpressure
        if (this.decoder.decodeQueueSize > 5) {
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }

      // Flush decoder to process remaining frames
      await this.decoder.flush();
    } catch (error) {
      throw new Error(`Error decoding video track: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    if (this.decoder) {
      this.decoder.close();
      this.decoder = null;
    }
    this.frames.forEach(frame => frame.close());
    this.frames = [];
  }
}
