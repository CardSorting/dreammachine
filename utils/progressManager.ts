/**
 * Progress Manager
 * Unified progress reporting with smooth interpolation and consistent callback handling
 */

export type ProgressCallback = (percent: number) => void;

export interface ProgressManagerOptions {
  startPercent?: number;
  endPercent?: number;
  minInterval?: number; // Minimum time between callbacks (ms) for smoothing
  onProgress: ProgressCallback;
}

/**
 * Progress manager for tracking and reporting encoding progress
 * Provides smooth interpolation and prevents callback spam
 */
export class ProgressManager {
  private currentPercent: number;
  private startPercent: number;
  private endPercent: number;
  private lastCallbackTime: number = 0;
  private minInterval: number;
  private onProgress: ProgressCallback;

  constructor(options: ProgressManagerOptions) {
    this.startPercent = options.startPercent ?? 0;
    this.endPercent = options.endPercent ?? 100;
    this.currentPercent = this.startPercent;
    this.minInterval = options.minInterval ?? 50; // 50ms default
    this.onProgress = options.onProgress;
  }

  /**
   * Update progress within the current range
   * @param progress Value between 0 and 1 representing progress within the range
   */
  update(progress: number): void {
    const clampedProgress = Math.max(0, Math.min(1, progress));
    const targetPercent = this.startPercent + clampedProgress * (this.endPercent - this.startPercent);

    // Throttle callbacks to prevent spam
    const now = Date.now();
    const timeSinceLastCallback = now - this.lastCallbackTime;

    if (timeSinceLastCallback >= this.minInterval || targetPercent >= this.endPercent) {
      this.currentPercent = targetPercent;
      this.onProgress(this.currentPercent);
      this.lastCallbackTime = now;
    } else {
      // Update internal state but don't call callback yet
      this.currentPercent = targetPercent;
    }
  }

  /**
   * Set progress to a specific percentage (absolute value)
   */
  set(percent: number): void {
    const clampedPercent = Math.max(this.startPercent, Math.min(this.endPercent, percent));
    this.currentPercent = clampedPercent;
    this.onProgress(this.currentPercent);
    this.lastCallbackTime = Date.now();
  }

  /**
   * Get current progress percentage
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
  }

  /**
   * Complete progress (set to end)
   */
  complete(): void {
    this.set(this.endPercent);
  }
}