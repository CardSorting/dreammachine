/**
 * Frame Budget Manager
 * Implements "prefer dropping frames over accumulating them" principle
 * 
 * Core Philosophy (from oom.doc):
 * - Never cache high-entropy frames
 * - Prefer dropping frames over accumulating them
 * - Bound concurrency aggressively
 * - Release resources immediately after use
 * - Treat memory as unknowable; respond to pressure instead
 * 
 * @module services/shared/memory/FrameBudgetManager
 */

import { getMemoryPressureMonitor, MemoryPressureLevel } from './MemoryPressureMonitor';
import { createLogger } from '../logging';

const logger = createLogger('FrameBudgetManager');

/**
 * Frame budget configuration
 */
export interface FrameBudgetConfig {
  /** Target frame rate */
  targetFps: number;
  /** Maximum frames that can be queued before dropping */
  maxQueuedFrames: number;
  /** Drop every Nth frame under warning pressure */
  warningDropRate: number;
  /** Drop every Nth frame under critical pressure */
  criticalDropRate: number;
  /** Minimum frames to keep (keyframes, first/last) */
  minFramesToKeep: number;
  /** Enable adaptive frame dropping */
  enableAdaptiveDropping: boolean;
}

const DEFAULT_CONFIG: FrameBudgetConfig = {
  targetFps: 30,
  maxQueuedFrames: 5,
  warningDropRate: 3,     // Drop every 3rd frame
  criticalDropRate: 2,    // Drop every 2nd frame
  minFramesToKeep: 1,
  enableAdaptiveDropping: true,
};

/**
 * Frame budget statistics
 */
export interface FrameBudgetStats {
  totalFrames: number;
  droppedFrames: number;
  processedFrames: number;
  dropRate: number;
  currentPressure: MemoryPressureLevel;
  averageProcessingTimeMs: number;
  budgetExceededCount: number;
}

/**
 * Frame decision result
 */
export interface FrameDecision {
  /** Whether to process this frame */
  shouldProcess: boolean;
  /** Reason for dropping (if dropped) */
  dropReason?: 'pressure' | 'queue_full' | 'rate_limit' | 'budget_exceeded';
  /** Recommended delay before next frame (ms) */
  recommendedDelayMs: number;
  /** Whether this is a keyframe (should not be dropped) */
  isKeyframe: boolean;
}

/**
 * Frame Budget Manager
 * Controls frame throughput to prevent memory exhaustion
 * Implements pressure-responsive frame dropping
 */
export class FrameBudgetManager {
  private readonly config: FrameBudgetConfig;
  private readonly memoryMonitor = getMemoryPressureMonitor();
  
  // Statistics
  private totalFrames = 0;
  private droppedFrames = 0;
  private processedFrames = 0;
  private budgetExceededCount = 0;
  private processingTimes: number[] = [];
  private readonly maxProcessingTimeSamples = 30;
  
  // Tracking
  private queuedFrameCount = 0;
  private lastFrameTime = 0;
  private consecutiveDrops = 0;
  private readonly targetFrameTimeMs: number;
  
  // Keyframe tracking
  private keyframeInterval: number;
  private lastKeyframeIndex = -1;

  constructor(config?: Partial<FrameBudgetConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.targetFrameTimeMs = 1000 / this.config.targetFps;
    this.keyframeInterval = this.config.targetFps; // Keyframe every second
  }

  /**
   * Decide whether to process a frame
   * Core implementation of "prefer dropping frames over accumulating them"
   */
  shouldProcessFrame(frameIndex: number, totalFrames: number): FrameDecision {
    this.totalFrames++;
    
    const pressureLevel = this.memoryMonitor.getCurrentLevel();
    const isKeyframe = this.isKeyframe(frameIndex, totalFrames);
    const isFirstOrLast = frameIndex === 0 || frameIndex === totalFrames - 1;
    
    // Never drop keyframes, first frame, or last frame
    if (isKeyframe || isFirstOrLast) {
      return this.processFrame(frameIndex, 0, true);
    }

    // Check if queue is full - immediate drop
    if (this.queuedFrameCount >= this.config.maxQueuedFrames) {
      return this.dropFrame('queue_full', pressureLevel);
    }

    // Pressure-based dropping
    if (this.config.enableAdaptiveDropping) {
      const dropDecision = this.checkPressureBasedDrop(frameIndex, pressureLevel);
      if (dropDecision) {
        return dropDecision;
      }
    }

    // Budget check - are we processing faster than target?
    const now = performance.now();
    const elapsed = now - this.lastFrameTime;
    if (this.lastFrameTime > 0 && elapsed < this.targetFrameTimeMs * 0.5) {
      // Processing too fast, add delay
      const delay = this.targetFrameTimeMs - elapsed;
      return this.processFrame(frameIndex, delay, false);
    }

    return this.processFrame(frameIndex, 0, false);
  }

  /**
   * Check if frame should be dropped based on pressure
   */
  private checkPressureBasedDrop(
    frameIndex: number,
    pressureLevel: MemoryPressureLevel
  ): FrameDecision | null {
    if (pressureLevel === 'normal') {
      this.consecutiveDrops = 0;
      return null;
    }

    const dropRate = pressureLevel === 'critical' 
      ? this.config.criticalDropRate 
      : this.config.warningDropRate;

    // Drop every Nth frame
    if (frameIndex % dropRate !== 0) {
      return null; // Don't drop this one
    }

    // Limit consecutive drops to prevent too much quality loss
    if (this.consecutiveDrops >= 3) {
      this.consecutiveDrops = 0;
      return null; // Force process after 3 consecutive drops
    }

    return this.dropFrame('pressure', pressureLevel);
  }

  /**
   * Mark frame as processed
   */
  private processFrame(
    frameIndex: number,
    recommendedDelayMs: number,
    isKeyframe: boolean
  ): FrameDecision {
    this.processedFrames++;
    this.queuedFrameCount++;
    this.lastFrameTime = performance.now();
    this.consecutiveDrops = 0;
    
    if (isKeyframe) {
      this.lastKeyframeIndex = frameIndex;
    }

    return {
      shouldProcess: true,
      recommendedDelayMs,
      isKeyframe,
    };
  }

  /**
   * Mark frame as dropped
   */
  private dropFrame(
    reason: FrameDecision['dropReason'],
    pressureLevel: MemoryPressureLevel
  ): FrameDecision {
    this.droppedFrames++;
    this.consecutiveDrops++;

    if (reason === 'queue_full') {
      this.budgetExceededCount++;
    }

    logger.debug('Frame dropped', {
      reason,
      pressureLevel,
      droppedFrames: this.droppedFrames,
      consecutiveDrops: this.consecutiveDrops,
    });

    // Calculate delay based on pressure
    const baseDelay = this.targetFrameTimeMs;
    const delay = pressureLevel === 'critical' 
      ? baseDelay * 2 
      : pressureLevel === 'warning' 
        ? baseDelay 
        : 0;

    return {
      shouldProcess: false,
      dropReason: reason,
      recommendedDelayMs: delay,
      isKeyframe: false,
    };
  }

  /**
   * Check if frame is a keyframe
   */
  private isKeyframe(frameIndex: number, totalFrames: number): boolean {
    // First and last are always keyframes
    if (frameIndex === 0 || frameIndex === totalFrames - 1) {
      return true;
    }
    // Regular keyframe interval
    return frameIndex % this.keyframeInterval === 0;
  }

  /**
   * Report that a frame has been fully processed and released
   */
  frameReleased(processingTimeMs?: number): void {
    this.queuedFrameCount = Math.max(0, this.queuedFrameCount - 1);
    
    if (processingTimeMs !== undefined) {
      this.processingTimes.push(processingTimeMs);
      if (this.processingTimes.length > this.maxProcessingTimeSamples) {
        this.processingTimes.shift();
      }
    }
  }

  /**
   * Force release all queued frames (emergency cleanup)
   */
  forceReleaseAll(): void {
    logger.warn('Force releasing all queued frames', {
      queuedFrameCount: this.queuedFrameCount,
    });
    this.queuedFrameCount = 0;
  }

  /**
   * Get current statistics
   */
  getStats(): FrameBudgetStats {
    const avgProcessingTime = this.processingTimes.length > 0
      ? this.processingTimes.reduce((a, b) => a + b, 0) / this.processingTimes.length
      : 0;

    return {
      totalFrames: this.totalFrames,
      droppedFrames: this.droppedFrames,
      processedFrames: this.processedFrames,
      dropRate: this.totalFrames > 0 
        ? this.droppedFrames / this.totalFrames 
        : 0,
      currentPressure: this.memoryMonitor.getCurrentLevel(),
      averageProcessingTimeMs: avgProcessingTime,
      budgetExceededCount: this.budgetExceededCount,
    };
  }

  /**
   * Check if we're within budget
   */
  isWithinBudget(): boolean {
    return this.queuedFrameCount < this.config.maxQueuedFrames;
  }

  /**
   * Get recommended delay before next frame
   */
  getRecommendedDelay(): number {
    const pressureLevel = this.memoryMonitor.getCurrentLevel();
    
    if (pressureLevel === 'critical') {
      return this.targetFrameTimeMs * 3;
    }
    if (pressureLevel === 'warning') {
      return this.targetFrameTimeMs * 1.5;
    }
    if (this.queuedFrameCount > this.config.maxQueuedFrames / 2) {
      return this.targetFrameTimeMs;
    }
    return 0;
  }

  /**
   * Reset statistics
   */
  reset(): void {
    this.totalFrames = 0;
    this.droppedFrames = 0;
    this.processedFrames = 0;
    this.budgetExceededCount = 0;
    this.processingTimes = [];
    this.queuedFrameCount = 0;
    this.lastFrameTime = 0;
    this.consecutiveDrops = 0;
    this.lastKeyframeIndex = -1;
  }

  /**
   * Set keyframe interval
   */
  setKeyframeInterval(interval: number): void {
    this.keyframeInterval = interval;
  }
}

/**
 * Create a frame budget manager for video encoding
 */
export function createVideoFrameBudget(fps: number = 30): FrameBudgetManager {
  return new FrameBudgetManager({
    targetFps: fps,
    maxQueuedFrames: 3,      // Very aggressive
    warningDropRate: 4,       // Drop every 4th frame
    criticalDropRate: 2,      // Drop every 2nd frame
    minFramesToKeep: 1,
    enableAdaptiveDropping: true,
  });
}

// Singleton for shared use
let sharedFrameBudget: FrameBudgetManager | null = null;

export function getFrameBudgetManager(): FrameBudgetManager {
  if (!sharedFrameBudget) {
    sharedFrameBudget = new FrameBudgetManager();
  }
  return sharedFrameBudget;
}

export function resetFrameBudgetManager(): void {
  if (sharedFrameBudget) {
    sharedFrameBudget.reset();
    sharedFrameBudget = null;
  }
}
