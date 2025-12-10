/**
 * Veo video frame extractor
 * Extracts frames from Veo video URLs using WebCodecs VideoDecoder or HTMLVideoElement fallback
 */

import * as MP4Box from 'mp4box';

// MP4Box type definitions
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

export interface FrameExtractionOptions {
  timestamp?: number; // Specific timestamp in seconds (default: current time)
  useWebCodecs?: boolean; // Prefer WebCodecs if available (default: true)
}

export interface ExtractedFrame {
  imageData: ImageData;
  timestamp: number;
  width: number;
  height: number;
}

/**
 * Veo video frame extractor
 * Supports both WebCodecs VideoDecoder (preferred) and HTMLVideoElement (fallback)
 */
export class VeoVideoFrameExtractor {
  private videoUrl: string;
  private videoElement: HTMLVideoElement | null = null;
  private decoder: VideoDecoder | null = null;
  private useWebCodecs: boolean;
  private mp4File: MP4File | null = null;
  private videoTrack: MP4Track | null = null;
  private codec: string | null = null;
  private videoWidth: number = 0;
  private videoHeight: number = 0;
  private timescale: number = 1000;
  private decoderConfigured: boolean = false;

  constructor(videoUrl: string, useWebCodecs: boolean = true) {
    this.videoUrl = videoUrl;
    this.useWebCodecs = useWebCodecs && typeof VideoDecoder !== 'undefined';
  }

  /**
   * Initialize the extractor
   */
  async initialize(): Promise<void> {
    if (this.useWebCodecs) {
      await this.initializeWebCodecs();
    } else {
      await this.initializeVideoElement();
    }
  }

  /**
   * Initialize WebCodecs VideoDecoder
   */
  private async initializeWebCodecs(): Promise<void> {
    try {
      // Fetch video as blob
      const response = await fetch(this.videoUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch video: ${response.statusText}`);
      }
      const videoBlob = await response.blob();

      // Parse MP4 container
      this.mp4File = await this.parseMP4Container(videoBlob);

      // Get video track info
      this.videoTrack = this.getVideoTrack(this.mp4File);
      if (!this.videoTrack) {
        this.mp4File.stop();
        throw new Error('No video track found in MP4 file');
      }

      // Extract codec and dimensions
      this.codec = this.getCodecFromTrack(this.videoTrack);
      const dimensions = this.getVideoDimensions(this.videoTrack);
      this.videoWidth = dimensions.width;
      this.videoHeight = dimensions.height;

      const info = this.mp4File.getInfo();
      if (!info) {
        this.mp4File.stop();
        throw new Error('Unable to get MP4 file info');
      }
      this.timescale = info.timescale || 1000;

      // Setup VideoDecoder
      await this.setupDecoder(this.codec);
    } catch (error) {
      // Fallback to video element if WebCodecs initialization fails
      console.warn('WebCodecs initialization failed, falling back to video element:', error);
      this.useWebCodecs = false;
      await this.initializeVideoElement();
    }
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
      // H.264/AVC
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
  private async setupDecoder(codec: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.decoder = new VideoDecoder({
        output: (frame: VideoFrame) => {
          // Frames are handled in extractFrameWebCodecs
          frame.close(); // Close frames we're not using immediately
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
   * Initialize HTMLVideoElement (fallback method)
   */
  private async initializeVideoElement(): Promise<void> {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;

      video.onloadedmetadata = () => {
        this.videoElement = video;
        resolve();
      };

      video.onerror = (error) => {
        reject(new Error(`Failed to load video: ${error}`));
      };

      video.src = this.videoUrl;
    });
  }

  /**
   * Extract a frame at a specific timestamp
   */
  async extractFrame(options: FrameExtractionOptions = {}): Promise<ExtractedFrame> {
    // Initialize if not already done
    if (this.useWebCodecs && !this.mp4File) {
      await this.initialize();
    } else if (!this.useWebCodecs && !this.videoElement) {
      await this.initialize();
    }

    const timestamp = options.timestamp ?? 0;

    if (this.useWebCodecs && this.mp4File && this.videoTrack && this.codec) {
      return this.extractFrameWebCodecs(timestamp);
    } else {
      return this.extractFrameVideoElement(timestamp);
    }
  }

  /**
   * Extract frame using HTMLVideoElement
   */
  private async extractFrameVideoElement(timestamp: number): Promise<ExtractedFrame> {
    if (!this.videoElement) {
      throw new Error('Video element not initialized');
    }

    const videoElement = this.videoElement; // Store reference for closure

    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }

      // Set canvas size to video size
      canvas.width = videoElement.videoWidth;
      canvas.height = videoElement.videoHeight;

      const onSeeked = () => {
        try {
          // Draw video frame to canvas
          ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);

          // Get image data
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

          resolve({
            imageData,
            timestamp: videoElement.currentTime,
            width: canvas.width,
            height: canvas.height,
          });

          // Cleanup
          videoElement.removeEventListener('seeked', onSeeked);
          videoElement.removeEventListener('error', onError);
        } catch (error) {
          reject(error);
        }
      };

      const onError = (error: Event) => {
        videoElement.removeEventListener('seeked', onSeeked);
        videoElement.removeEventListener('error', onError);
        reject(new Error(`Failed to seek video: ${error}`));
      };

      videoElement.addEventListener('seeked', onSeeked, { once: true });
      videoElement.addEventListener('error', onError, { once: true });

      // Seek to timestamp
      videoElement.currentTime = timestamp;
    });
  }

  /**
   * Extract frame using WebCodecs VideoDecoder
   */
  private async extractFrameWebCodecs(timestamp: number): Promise<ExtractedFrame> {
    if (!this.mp4File || !this.videoTrack || !this.codec) {
      throw new Error('WebCodecs decoder not properly initialized');
    }

    const codec = this.codec; // Store reference for closure
    const targetTimestampMicroseconds = timestamp * 1_000_000; // Convert to microseconds
    let closestFrame: VideoFrame | null = null;
    let closestTimestampDiff = Infinity;
    let decoderError: Error | null = null;

    return new Promise<ExtractedFrame>((resolve, reject) => {
      // Create a new decoder instance for this extraction to avoid conflicts
      const extractionDecoder = new VideoDecoder({
        output: (frame: VideoFrame) => {
          const frameTimestamp = frame.timestamp;
          const timestampDiff = Math.abs(frameTimestamp - targetTimestampMicroseconds);

          // Track the closest frame to the target timestamp
          if (timestampDiff < closestTimestampDiff) {
            if (closestFrame) {
              closestFrame.close();
            }
            closestFrame = frame.clone(); // Clone to keep it alive
            closestTimestampDiff = timestampDiff;
          } else {
            frame.close(); // Close frames we don't need
          }
        },
        error: (error: Error) => {
          decoderError = error;
          if (closestFrame) {
            closestFrame.close();
            closestFrame = null;
          }
        },
      });

      try {
        extractionDecoder.configure({
          codec,
          hardwareAcceleration: 'prefer-hardware',
          optimizeForLatency: false,
        });

        // Decode frames until we reach the target timestamp
        this.decodeFramesUntilTimestamp(
          extractionDecoder,
          targetTimestampMicroseconds
        ).then(async () => {
          // Wait for decoder to finish processing all queued chunks
          await extractionDecoder.flush();

          // Check for decoder errors
          if (decoderError) {
            extractionDecoder.close();
            reject(new Error(`VideoDecoder error during frame extraction: ${decoderError.message}`));
            return;
          }

          // Use the closest frame we found
          if (!closestFrame) {
            extractionDecoder.close();
            reject(new Error('No frame found at or near the target timestamp'));
            return;
          }

          try {
            // Convert VideoFrame to ImageData
            const imageData = this.videoFrameToImageData(closestFrame);
            const frameTimestamp = closestFrame.timestamp / 1_000_000; // Convert back to seconds
            closestFrame.close();
            extractionDecoder.close();

            resolve({
              imageData,
              timestamp: frameTimestamp,
              width: this.videoWidth,
              height: this.videoHeight,
            });
          } catch (error) {
            closestFrame.close();
            extractionDecoder.close();
            reject(error);
          }
        }).catch((error) => {
          if (closestFrame) {
            closestFrame.close();
          }
          extractionDecoder.close();
          reject(error);
        });
      } catch (error) {
        if (closestFrame) {
          closestFrame.close();
        }
        extractionDecoder.close();
        reject(new Error(`Failed to configure extraction decoder: ${error instanceof Error ? error.message : String(error)}`));
      }
    });
  }

  /**
   * Decode frames until we reach the target timestamp
   */
  private async decodeFramesUntilTimestamp(
    decoder: VideoDecoder,
    targetTimestampMicroseconds: number
  ): Promise<void> {
    if (!this.mp4File || !this.videoTrack) {
      throw new Error('MP4 file or video track not available');
    }

    try {
      const sampleIterator = this.mp4File.getSampleIterator(this.videoTrack.id, undefined, undefined);

      // Process samples using async iterator
      for await (const sample of sampleIterator) {
        // Convert DTS to microseconds
        const sampleTimestamp = (sample.dts / this.timescale) * 1_000_000;

        // Stop if we've passed the target timestamp (we'll use the closest frame)
        if (sampleTimestamp > targetTimestampMicroseconds + 100000) {
          // Add small buffer to ensure we get the frame
          break;
        }

        // Create EncodedVideoChunk from sample data
        const chunk = new EncodedVideoChunk({
          type: sample.is_sync ? 'key' : 'delta',
          timestamp: sampleTimestamp,
          duration: (sample.duration / this.timescale) * 1_000_000,
          data: sample.data,
        });

        // Decode chunk
        decoder.decode(chunk);

        // Handle backpressure
        if (decoder.decodeQueueSize > 5) {
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }

      // Flush decoder to process remaining frames
      await decoder.flush();
    } catch (error) {
      throw new Error(`Error decoding video track: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Convert VideoFrame to ImageData
   */
  private videoFrameToImageData(frame: VideoFrame): ImageData {
    const canvas = document.createElement('canvas');
    canvas.width = frame.displayWidth;
    canvas.height = frame.displayHeight;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get canvas context for frame conversion');
    }

    // Draw VideoFrame to canvas
    ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);

    // Get ImageData from canvas
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  }

  /**
   * Extract multiple frames at different timestamps
   */
  async extractFrames(timestamps: number[]): Promise<ExtractedFrame[]> {
    const frames: ExtractedFrame[] = [];

    for (const timestamp of timestamps) {
      const frame = await this.extractFrame({ timestamp });
      frames.push(frame);
    }

    return frames;
  }

  /**
   * Extract frames at regular intervals
   */
  async extractFramesAtInterval(
    interval: number, // Interval in seconds
    startTime: number = 0,
    endTime?: number
  ): Promise<ExtractedFrame[]> {
    if (!this.videoElement) {
      await this.initialize();
    }

    const duration = endTime ?? (this.videoElement?.duration ?? 0);
    const timestamps: number[] = [];

    for (let t = startTime; t < duration; t += interval) {
      timestamps.push(t);
    }

    return this.extractFrames(timestamps);
  }

  /**
   * Get video duration
   */
  async getDuration(): Promise<number> {
    if (this.useWebCodecs && this.mp4File) {
      const info = this.mp4File.getInfo();
      if (info) {
        return info.duration / (info.timescale || 1000);
      }
    }

    if (!this.videoElement) {
      await this.initialize();
    }

    return this.videoElement?.duration ?? 0;
  }

  /**
   * Get video dimensions
   */
  async getDimensions(): Promise<{ width: number; height: number }> {
    if (this.useWebCodecs && this.videoWidth > 0 && this.videoHeight > 0) {
      return {
        width: this.videoWidth,
        height: this.videoHeight,
      };
    }

    if (!this.videoElement) {
      await this.initialize();
    }

    return {
      width: this.videoElement?.videoWidth ?? 0,
      height: this.videoElement?.videoHeight ?? 0,
    };
  }

  /**
   * Cleanup resources
   */
  dispose(): void {
    if (this.videoElement) {
      this.videoElement.src = '';
      this.videoElement.load();
      this.videoElement = null;
    }

    if (this.decoder) {
      this.decoder.close();
      this.decoder = null;
    }

    if (this.mp4File) {
      this.mp4File.stop();
      this.mp4File = null;
    }

    this.videoTrack = null;
    this.codec = null;
    this.videoWidth = 0;
    this.videoHeight = 0;
    this.decoderConfigured = false;
  }
}

/**
 * Factory function to create a frame extractor
 */
export async function createVeoVideoFrameExtractor(
  videoUrl: string,
  useWebCodecs: boolean = true
): Promise<VeoVideoFrameExtractor> {
  const extractor = new VeoVideoFrameExtractor(videoUrl, useWebCodecs);
  await extractor.initialize();
  return extractor;
}

/**
 * Quick function to extract a single frame
 */
export async function extractFrameFromVeoVideo(
  videoUrl: string,
  timestamp: number = 0
): Promise<ExtractedFrame> {
  const extractor = await createVeoVideoFrameExtractor(videoUrl);
  try {
    return await extractor.extractFrame({ timestamp });
  } finally {
    extractor.dispose();
  }
}
