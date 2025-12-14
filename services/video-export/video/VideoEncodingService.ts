/**
 * Video Encoding Service
 * Handles video frame encoding loop with backpressure and progress tracking
 * 
 * Design Principles (from oom.doc):
 * - Never cache high-entropy frames
 * - Prefer dropping frames over accumulating them
 * - Bound concurrency aggressively
 * - Release resources immediately after use
 * - Treat memory as unknowable; respond to pressure instead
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
  FrameBudgetManager,
  createVideoFrameBudget,
  sleep,
} from '../../shared/memory';
import { createLogger } from '../../shared/logging';

const logger = createLogger('VideoEncodingService');

/**
 * How often to yield to main thread (every N frames)
 * Reduced for faster processing - only yield when necessary
 */
const YIELD_INTERVAL = 5; // Increased from 2 - less yielding = faster encoding

/**
 * How often to hint GC (every N frames)
 * Reduced frequency for better performance in high-velocity mode
 */
const GC_HINT_FRAMES = 60; // Increased from 30 - less GC hints = faster encoding

/**
 * Video encoding service implementation
 * Implements pressure-responsive frame dropping and aggressive memory management
 */
export class VideoEncodingService implements IVideoEncodingService {
  private frameService: IVideoFrameService;
  private readonly backpressure = getVideoRenderingBackpressure();
  private readonly memoryMonitor = getMemoryPressureMonitor();
  private frameBudget: FrameBudgetManager | null = null;
  private consecutiveBackpressure: number = 0;

  constructor(frameService: IVideoFrameService) {
    this.frameService = frameService;
  }

  /**
   * Encode video frames with backpressure control and frame dropping
   * Implements "prefer dropping frames over accumulating them"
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
    
    // Initialize frame budget manager for this encoding session
    this.frameBudget = createVideoFrameBudget(config.fps);
    this.frameBudget.setKeyframeInterval(config.keyframeInterval);

    let processedFrames = 0;
    let droppedFrames = 0;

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

      // Check frame budget - should we process or drop this frame?
      const decision = this.frameBudget.shouldProcessFrame(frameIdx, totalFrames);
      
      if (!decision.shouldProcess) {
        // Drop this frame - apply recommended delay
        droppedFrames++;
        if (decision.recommendedDelayMs > 0) {
          await sleep(decision.recommendedDelayMs);
        }
        
        // Still report progress for dropped frames
        if (onProgress) {
          onProgress((frameIdx + 1) / totalFrames);
        }
        continue;
      }

      // Apply backpressure control
      await this.applyBackpressure(encoderManager, frameIdx);

      const startTime = performance.now();
      // SMOOTH FRAME TIMING: Use precise sub-frame timing for seamless playback
      // Ensures perfect frame alignment and smooth transitions
      const timeInSeconds = frameIdx / config.fps;
      // Calculate timestamp in microseconds with high precision
      // Use precise calculation to avoid timing drift
      const timestampMicro = Math.round((frameIdx / config.fps) * 1_000_000);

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

      // Encode frame with keyframe flag
      await encoderManager.encodeVideoFrame(frame, {
        keyFrame: decision.isKeyframe,
      });
      
      // Close frame IMMEDIATELY to free memory (critical for OOM prevention)
      frame.close();
      
      // Report frame released to budget manager
      const processingTime = performance.now() - startTime;
      this.frameBudget.frameReleased(processingTime);
      processedFrames++;

      // Apply recommended delay from budget manager
      if (decision.recommendedDelayMs > 0) {
        await sleep(decision.recommendedDelayMs);
      }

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
        const budgetStats = this.frameBudget.getStats();
        
        logger.info('Encoding progress', {
          progress: `${currentProgress.toFixed(1)}%`,
          frame: `${frameIdx + 1}/${totalFrames}`,
          pressureLevel,
          droppedFrames: budgetStats.droppedFrames,
          dropRate: `${(budgetStats.dropRate * 100).toFixed(1)}%`,
        });
      }
    }

    // Log final encoding stats
    const budgetStats = this.frameBudget.getStats();
    logger.info('Encoding complete', {
      totalFrames,
      processedFrames,
      droppedFrames: budgetStats.droppedFrames,
      dropRate: `${(budgetStats.dropRate * 100).toFixed(1)}%`,
      averageProcessingTimeMs: budgetStats.averageProcessingTimeMs.toFixed(2),
    });

    // Clean up frame budget
    this.frameBudget.reset();
    this.frameBudget = null;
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
