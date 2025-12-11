/**
 * Video Encoding Service
 * Handles video frame encoding with progress tracking
 */

import type { IVideoEncodingService } from '../interfaces';
import type { EncoderManager } from '@/services/video-coordination/shared/encoding/EncoderManager';
import type { VideoFrameService } from '../../../video-coordination/shared/video/VideoFrameService';
import { VideoEncodingError } from '../errors/audioReplacementErrors';

/**
 * Video encoding service implementation
 */
export class VideoEncodingService implements IVideoEncodingService {
  /**
   * Encode video frames
   */
  async encodeFrames(
    frames: VideoFrame[],
    encoderManager: EncoderManager,
    frameService: VideoFrameService,
    fps: number,
    onProgress?: (progress: number) => void
  ): Promise<void> {
    if (frames.length === 0) {
      throw new VideoEncodingError('No frames to encode');
    }

    try {
      for (let i = 0; i < frames.length; i++) {
        const frame = frames[i];
        const timestamp = (i / fps) * 1_000_000;

        // Create a new VideoFrame with correct timestamp using shared service
        const canvas = document.createElement('canvas');
        canvas.width = frame.displayWidth;
        canvas.height = frame.displayHeight;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          frame.close();
          throw new VideoEncodingError('Failed to get canvas context');
        }

        try {
          ctx.drawImage(frame, 0, 0);
          const newFrame = await frameService.createFrameFromCanvas(
            canvas,
            timestamp
          );

          // Use encoder manager for consistent encoding
          await encoderManager.encodeVideoFrame(newFrame, {
            keyFrame: i % (fps * 2) === 0,
          });
          newFrame.close();
        } catch (error) {
          frame.close();
          throw new VideoEncodingError(
            `Failed to encode frame ${i}`,
            error instanceof Error ? error : new Error(String(error))
          );
        }

        frame.close();

        // Report progress periodically
        if (onProgress && i % 30 === 0) {
          const progress = i / frames.length;
          onProgress(progress);
        }
      }

      // Report final progress
      if (onProgress) {
        onProgress(1.0);
      }
    } catch (error) {
      // Cleanup remaining frames on error
      for (let i = 0; i < frames.length; i++) {
        try {
          frames[i].close();
        } catch {
          // Ignore cleanup errors
        }
      }
      throw error instanceof Error
        ? error
        : new VideoEncodingError(String(error));
    }
  }
}
