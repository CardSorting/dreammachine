/**
 * Unified Progress Manager
 * Replaces ALL progress systems with a single unified implementation
 * Supports: ProgressManager, ProgressMapper, ProgressCoordinator, VideoProgressService, FrameExtractionProgressReporter
 */

import type { IProgressManager, UnifiedProgressCallback, ProgressRange, ProgressPhaseConfig } from '../interfaces/IProgressManager';

/**
 * Unified progress manager options
 */
export interface UnifiedProgressManagerOptions {
  startPercent?: number;
  endPercent?: number;
  minInterval?: number;
  onProgress?: UnifiedProgressCallback;
  phases?: Record<string, ProgressPhaseConfig>;
}

/**
 * Unified progress manager implementation
 * Combines all progress management patterns into a single, modern implementation
 */
export class UnifiedProgressManager implements IProgressManager {
  private currentPercent: number;
  private startPercent: number;
  private endPercent: number;
  private lastCallbackTime: number = 0;
  private minInterval: number;
  private onProgress?: UnifiedProgressCallback;
  private phases: Map<string, ProgressPhaseConfig>;
  private currentPhase: string | null = null;

  constructor(options: UnifiedProgressManagerOptions = {}) {
    this.startPercent = options.startPercent ?? 0;
    this.endPercent = options.endPercent ?? 100;
    this.currentPercent = this.startPercent;
    this.minInterval = options.minInterval ?? 50;
    this.onProgress = options.onProgress;
    this.phases = new Map(Object.entries(options.phases ?? {}));
  }

  /**
   * Update progress within the current range (0-1)
   */
  update(progress: number): void {
    const clampedProgress = Math.max(0, Math.min(1, progress));
    const targetPercent = this.startPercent + clampedProgress * (this.endPercent - this.startPercent);
    this.set(targetPercent);
  }

  /**
   * Set progress to specific percentage (absolute)
   */
  set(percent: number): void {
    const clampedPercent = Math.max(this.startPercent, Math.min(this.endPercent, percent));
    
    // Throttle callbacks to prevent spam
    const now = Date.now();
    const timeSinceLastCallback = now - this.lastCallbackTime;

    if (timeSinceLastCallback >= this.minInterval || clampedPercent >= this.endPercent) {
      this.currentPercent = clampedPercent;
      this.onProgress?.(this.currentPercent);
      this.lastCallbackTime = now;
    } else {
      // Update internal state but don't call callback yet
      this.currentPercent = clampedPercent;
    }
  }

  /**
   * Get current progress
   */
  get(): number {
    return this.currentPercent;
  }

  /**
   * Reset progress to start
   */
  reset(): void {
    this.currentPercent = this.startPercent;
    this.lastCallbackTime = 0;
    this.currentPhase = null;
  }

  /**
   * Complete progress (set to end)
   */
  complete(): void {
    this.set(this.endPercent);
  }

  /**
   * Map phase progress to overall progress
   */
  mapPhaseProgress(phase: string, phaseProgress: number): void {
    const phaseConfig = this.phases.get(phase);
    if (!phaseConfig) {
      console.warn(`Phase "${phase}" not found in configuration`);
      return;
    }

    const clampedProgress = Math.max(0, Math.min(1, phaseProgress));
    const range = phaseConfig.range.end - phaseConfig.range.start;
    const mappedProgress = phaseConfig.range.start + clampedProgress * range;
    this.set(mappedProgress);
  }

  /**
   * Set phase start
   */
  setPhaseStart(phase: string): void {
    const phaseConfig = this.phases.get(phase);
    if (phaseConfig) {
      this.set(phaseConfig.range.start);
      this.currentPhase = phase;
    }
  }

  /**
   * Set phase end
   */
  setPhaseEnd(phase: string): void {
    const phaseConfig = this.phases.get(phase);
    if (phaseConfig) {
      this.set(phaseConfig.range.end);
      this.currentPhase = null;
    }
  }

  /**
   * Create phase callback
   */
  createPhaseCallback(phase: string): (progress: number) => void {
    return (progress: number) => {
      this.mapPhaseProgress(phase, progress);
    };
  }

  /**
   * Register a phase configuration
   */
  registerPhase(name: string, config: ProgressPhaseConfig): void {
    this.phases.set(name, config);
  }

  /**
   * Get current phase
   */
  getCurrentPhase(): string | null {
    return this.currentPhase;
  }

  /**
   * Update progress callback
   */
  setProgressCallback(callback: UnifiedProgressCallback): void {
    this.onProgress = callback;
  }
}
