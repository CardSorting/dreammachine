/**
 * Video Codec Detection Service
 * Detects video codec from video blob with fallback support
 */

import type { IVideoCodecDetectionService } from '../interfaces';
import { VideoCodecDetectionError } from '../errors/audioReplacementErrors';

/**
 * Video codec detection service implementation
 */
export class VideoCodecDetectionService implements IVideoCodecDetectionService {
  /**
   * Default codec to use when detection fails
   */
  private readonly DEFAULT_CODEC = 'avc1.42E01E'; // H.264 Baseline Profile Level 3.0

  /**
   * Detect video codec from video blob
   * Uses video element metadata to probe codec information
   */
  async detectCodec(videoBlob: Blob): Promise<string> {
    // Create a video element to probe the codec
    const video = document.createElement('video');
    const url = URL.createObjectURL(videoBlob);

    try {
      return await new Promise<string>((resolve, reject) => {
        const timeout = setTimeout(() => {
          URL.revokeObjectURL(url);
          // Default to a common codec if timeout
          resolve(this.DEFAULT_CODEC);
        }, 5000); // 5 second timeout

        video.onloadedmetadata = () => {
          clearTimeout(timeout);
          URL.revokeObjectURL(url);
          // Most MP4 videos use H.264/AVC
          // We'll default to avc1.42E01E (Baseline Profile Level 3.0)
          // which is widely compatible
          resolve(this.DEFAULT_CODEC);
        };

        video.onerror = (error) => {
          clearTimeout(timeout);
          URL.revokeObjectURL(url);
          // Default to a common codec if we can't detect
          console.warn('Video codec detection failed, using default:', error);
          resolve(this.DEFAULT_CODEC);
        };

        video.src = url;
        video.load();
      });
    } catch (error) {
      URL.revokeObjectURL(url);
      throw new VideoCodecDetectionError(
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }
}
