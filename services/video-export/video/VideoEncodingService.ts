/**
 * Video Encoding Service
 * Handles video frame encoding loop with backpressure and progress tracking
 */

import type { IEncoderManager } from '../../video-coordination/interfaces/IEncoderManager';
import type { VideoEncodingConfig } from '../core/VideoExportConfig';
import type { IVideoFrameService } from '../../video-coordination/interfaces/IVideoFrame';
import { IVideoEncodingService } from '../core/interfaces';

/**
 * Video encoding service implementation
 */
export class VideoEncodingService implements IVideoEncodingService {
  private frameService: IVideoFrameService;

  constructor(frameService: IVideoFrameService) {
    this.frameService = frameService;
  }

  /**
   * Encode video frames
   */
  async encodeFrames(
    totalFrames: number,
    config: VideoEncodingConfig,
    encoderManager: IEncoderManager,
    signal: AbortSignal,
    renderFrame: (frameIndex: number, timeInSeconds: number) => Promise<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }>,
    onProgress?: (progress: number) => void
  ): Promise<void> {
    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      // Check for abort
      if (signal.aborted) {
        throw new Error('Aborted');
      }

      // Check encoder state
      if (encoderManager.getVideoEncoderState() !== 'configured') {
        throw new Error('VideoEncoder closed unexpectedly');
      }

      const timeInSeconds = frameIdx / config.fps;
      // Calculate timestamp in microseconds: frameIndex / fps * 1,000,000
      const timestampMicro = (frameIdx / config.fps) * 1_000_000;

      // Render frame
      const { canvas, ctx } = await renderFrame(frameIdx, timeInSeconds);

      // Create VideoFrame
      const frame = await this.frameService.createFrameFromCanvas(canvas, timestampMicro);

      // Validate canvas content on first frame only
      if (frameIdx === 0) {
        const imageData = ctx.getImageData(0, 0, config.width, config.height);
        this.frameService.validateCanvasContent(imageData, frameIdx, false);
      }

      // Encode frame with optimized keyframe interval
      const keyFrameInterval = config.keyframeInterval;
      await encoderManager.encodeVideoFrame(frame, {
        keyFrame: frameIdx % keyFrameInterval === 0,
      });
      frame.close();

      // Report progress
      if (onProgress) {
        onProgress((frameIdx + 1) / totalFrames);
      }

      // Log progress periodically
      if (frameIdx > 0 && frameIdx % (config.fps * 2) === 0) {
        const currentProgress = ((frameIdx + 1) / totalFrames) * 100;
        console.log(`📊 Progress: ${currentProgress.toFixed(1)}% (frame ${frameIdx + 1}/${totalFrames})`);
      }
    }
  }
}
