/**
 * Video Encoding Service
 * Handles video frame encoding loop with backpressure and progress tracking
 * 
 * Features:
 * - Memory-aware encoding with backpressure control
 * - Encoder queue monitoring
 * - Automatic throttling under pressure
 * 
 * @module services/video-export/video/VideoEncodingService
 */

import type { IEncoderManager } from '../../video-coordination/interfaces/IEncoderManager';
import type { VideoEncodingConfig } from '../core/VideoExportConfig';
import type { IVideoFrameService } from '../../video-coordination/interfaces/IVideoFrame';
import { IVideoEncodingService } from '../core/interfaces';
import {
  getVideoRenderingBackpressure,
  getMemoryPressureMonitor,
  yieldToMain,
  yieldEvery,
  hintGC,
} from '../../shared/memory';
import { createLogger } from '../../shared/logging';

const logger = createLogger('VideoEncodingService');

/**
 * How often to yield to main thread (every N frames)
 */
const YIELD_INTERVAL = 3;

/**
 * How often to hint GC (every N frames, scaled by FPS)
 */
const GC_HINT_FRAMES = 60; // Approximately every second at 30fps

/**
 * Video encoding service implementation
 * Includes memory-conscious encoding with backpressure
 */
export class VideoEncodingService implements IVideoEncodingService {
  private frameService: IVideoFrameService;
  private readonly backpressure = getVideoRenderingBackpressure();
  private readonly memoryMonitor = getMemoryPressureMonitor();
  private consecutiveBackpressure: number = 0;

  constructor(frameService: IVideoFrameService) {
    this.frameService = frameService;
  }

  /**
   * Encode video frames with backpressure control
   */
  async encodeFrames(
    totalFrames: number,
    config: VideoEncodingConfig,
    encoderManager: IEncoderManager,
    signal: AbortSignal,
    renderFrame: (frameIndex: number, timeInSeconds: number) => Promise<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }>,
    onProgress?: (progress: number) => void
  ): Promise<void> {
    this.consecutiveBackpressure = 0;

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      // Check for abort
      if (signal.aborted) {
        throw new Error('Aborted');
      }

      // Check encoder state
      if (encoderManager.getVideoEncoderState() !== 'configured') {
        throw new Error('VideoEncoder closed unexpectedly');
      }

      // Yield periodically to prevent UI freeze
      await yieldEvery(frameIdx, YIELD_INTERVAL);

      // Apply backpressure control
      await this.applyBackpressure(encoderManager, frameIdx);

      const timeInSeconds = frameIdx / config.fps;
      // Calculate timestamp in microseconds: frameIndex / fps * 1,000,000
      const timestampMicro = (frameIdx / config.fps) * 1_000_000;

      // Render frame with backpressure-controlled execution
      const { canvas, ctx } = await this.backpressure.execute(async () => {
        return renderFrame(frameIdx, timeInSeconds);
      });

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
      
      // Close frame immediately to free memory
      frame.close();

      // Report progress
      if (onProgress) {
        onProgress((frameIdx + 1) / totalFrames);
      }

      // Hint GC periodically to help browser reclaim memory
      if (frameIdx > 0 && frameIdx % GC_HINT_FRAMES === 0) {
        hintGC();
        // Extra yield after GC hint
        await yieldToMain();
      }

      // Log progress periodically with memory info
      if (frameIdx > 0 && frameIdx % (config.fps * 2) === 0) {
        const currentProgress = ((frameIdx + 1) / totalFrames) * 100;
        const pressureLevel = this.memoryMonitor.getCurrentLevel();
        const backpressureStats = this.backpressure.getStats();
        
        logger.info('Encoding progress', {
          progress: `${currentProgress.toFixed(1)}%`,
          frame: `${frameIdx + 1}/${totalFrames}`,
          pressureLevel,
          throttleEvents: backpressureStats.throttleEvents,
        });
      }
    }

    // Log final encoding stats
    const stats = this.backpressure.getStats();
    logger.info('Encoding complete', {
      totalFrames,
      delayedFrames: stats.delayedOperations,
      averageDelayMs: stats.averageDelayMs.toFixed(2),
      throttleEvents: stats.throttleEvents,
    });
  }

  /**
   * Apply backpressure based on encoder queue and memory pressure
   */
  private async applyBackpressure(
    encoderManager: IEncoderManager,
    frameIdx: number
  ): Promise<void> {
    // Check memory pressure
    const pressureLevel = this.memoryMonitor.getCurrentLevel();
    
    // Check encoder queue size (if available)
    const queueSize = this.getEncoderQueueSize(encoderManager);
    
    let delay = 0;

    // Memory-based backpressure
    if (pressureLevel === 'critical') {
      delay = 100; // 100ms delay under critical pressure
      this.consecutiveBackpressure++;
      
      if (this.consecutiveBackpressure > 5) {
        // Extended delay if consecutive critical
        delay = 200;
        logger.warn('Extended backpressure due to sustained critical memory', {
          frameIdx,
          consecutiveBackpressure: this.consecutiveBackpressure,
        });
      }
    } else if (pressureLevel === 'warning') {
      delay = 20; // 20ms delay under warning
      this.consecutiveBackpressure = Math.max(0, this.consecutiveBackpressure - 1);
    } else {
      this.consecutiveBackpressure = 0;
    }

    // Encoder queue-based backpressure (additive)
    if (queueSize > 10) {
      delay += Math.min(50, (queueSize - 10) * 5);
      this.consecutiveBackpressure++;
    } else if (queueSize > 5) {
      delay += 10;
    }

    // Apply delay if needed
    if (delay > 0) {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  /**
   * Get encoder queue size if available
   */
  private getEncoderQueueSize(encoderManager: IEncoderManager): number {
    // Try to access encodeQueueSize if available
    try {
      const encoder = (encoderManager as any).videoEncoder;
      if (encoder && typeof encoder.encodeQueueSize === 'number') {
        return encoder.encodeQueueSize;
      }
    } catch {
      // Queue size not available
    }
    return 0;
  }
}
