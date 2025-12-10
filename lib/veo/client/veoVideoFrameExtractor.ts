/**
 * Veo video frame extractor
 * Extracts frames from Veo video URLs using WebCodecs VideoDecoder or HTMLVideoElement fallback
 */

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
    // For WebCodecs, we need to fetch the video and decode it
    // This is more complex and requires proper video decoding setup
    // For now, we'll use the video element approach as it's simpler
    // WebCodecs implementation can be added later with proper codec configuration
    this.useWebCodecs = false;
    await this.initializeVideoElement();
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
    if (!this.videoElement) {
      await this.initialize();
    }

    const timestamp = options.timestamp ?? 0;

    if (this.useWebCodecs && this.decoder) {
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

    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }

      // Set canvas size to video size
      canvas.width = this.videoElement!.videoWidth;
      canvas.height = this.videoElement!.videoHeight;

      const onSeeked = () => {
        try {
          // Draw video frame to canvas
          ctx.drawImage(this.videoElement!, 0, 0, canvas.width, canvas.height);

          // Get image data
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

          resolve({
            imageData,
            timestamp: this.videoElement!.currentTime,
            width: canvas.width,
            height: canvas.height,
          });

          // Cleanup
          this.videoElement!.removeEventListener('seeked', onSeeked);
          this.videoElement!.removeEventListener('error', onError);
        } catch (error) {
          reject(error);
        }
      };

      const onError = (error: Event) => {
        this.videoElement!.removeEventListener('seeked', onSeeked);
        this.videoElement!.removeEventListener('error', onError);
        reject(new Error(`Failed to seek video: ${error}`));
      };

      this.videoElement.addEventListener('seeked', onSeeked, { once: true });
      this.videoElement.addEventListener('error', onError, { once: true });

      // Seek to timestamp
      this.videoElement.currentTime = timestamp;
    });
  }

  /**
   * Extract frame using WebCodecs VideoDecoder
   * Note: This is a placeholder - full implementation requires proper codec setup
   */
  private async extractFrameWebCodecs(timestamp: number): Promise<ExtractedFrame> {
    // WebCodecs implementation would go here
    // This requires:
    // 1. Fetching the video as a stream
    // 2. Configuring VideoDecoder with proper codec
    // 3. Decoding frames until we reach the desired timestamp
    // 4. Converting decoded frame to ImageData
    throw new Error('WebCodecs implementation not yet complete - using video element fallback');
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
    if (!this.videoElement) {
      await this.initialize();
    }

    return this.videoElement?.duration ?? 0;
  }

  /**
   * Get video dimensions
   */
  async getDimensions(): Promise<{ width: number; height: number }> {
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
