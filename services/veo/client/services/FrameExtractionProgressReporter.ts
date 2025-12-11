/**
 * Frame Extraction Progress Reporter
 * Handles progress reporting for frame extraction operations
 */

import type { IProgressReporter } from '../interfaces';
import type { AudioReplacementProgressCallback } from '../../shared/types';
import type { FrameExtractionConfig } from '../config/frameExtractionConfig';

/**
 * Progress reporter implementation
 */
export class FrameExtractionProgressReporter implements IProgressReporter {
  private config: FrameExtractionConfig;
  private onProgress?: AudioReplacementProgressCallback;
  private lastReportedFrameCount: number = 0;
  private lastReportedSampleCount: number = 0;

  constructor(
    config: FrameExtractionConfig,
    onProgress?: AudioReplacementProgressCallback
  ) {
    this.config = config;
    this.onProgress = onProgress;
  }

  /**
   * Set or update the progress callback
   */
  setProgressCallback(onProgress?: AudioReplacementProgressCallback): void {
    this.onProgress = onProgress;
  }

  /**
   * Report initialization progress
   */
  reportInitialization(progress: number): void {
    if (!this.onProgress) return;

    const range =
      this.config.progress.initializationEnd -
      this.config.progress.initializationStart;
    const mappedProgress =
      this.config.progress.initializationStart + progress * range;
    this.onProgress(Math.min(100, Math.max(0, mappedProgress)));
  }

  /**
   * Report decoding progress based on frame count
   */
  reportDecodingByFrames(frameCount: number, estimatedTotal?: number): void {
    if (!this.onProgress) return;

    // Only report at configured intervals
    if (
      frameCount - this.lastReportedFrameCount <
      this.config.progress.reportInterval
    ) {
      return;
    }

    this.lastReportedFrameCount = frameCount;

    if (estimatedTotal) {
      const progress = frameCount / estimatedTotal;
      const range =
        this.config.progress.decodingEnd -
        this.config.progress.decodingStart;
      const mappedProgress =
        this.config.progress.decodingStart + progress * range;
      this.onProgress(Math.min(100, Math.max(0, mappedProgress)));
    } else {
      // Estimate progress based on frame count (heuristic)
      const estimatedProgress = Math.min(
        this.config.progress.decodingEnd,
        this.config.progress.decodingStart +
          (frameCount / 1000) *
            (this.config.progress.decodingEnd -
              this.config.progress.decodingStart)
      );
      this.onProgress(Math.min(100, Math.max(0, estimatedProgress)));
    }
  }

  /**
   * Report decoding progress based on sample count
   */
  reportDecodingBySamples(sampleCount: number, estimatedTotal?: number): void {
    if (!this.onProgress) return;

    // Only report at configured intervals
    if (
      sampleCount - this.lastReportedSampleCount <
      this.config.progress.reportInterval
    ) {
      return;
    }

    this.lastReportedSampleCount = sampleCount;

    if (estimatedTotal) {
      const progress = sampleCount / estimatedTotal;
      const range =
        this.config.progress.decodingEnd -
        this.config.progress.decodingStart;
      const mappedProgress =
        this.config.progress.decodingStart + progress * range;
      this.onProgress(Math.min(100, Math.max(0, mappedProgress)));
    } else {
      // Estimate progress based on sample count (heuristic)
      const estimatedProgress = Math.min(
        this.config.progress.decodingEnd,
        this.config.progress.decodingStart +
          (sampleCount / 1000) *
            (this.config.progress.decodingEnd -
              this.config.progress.decodingStart)
      );
      this.onProgress(Math.min(100, Math.max(0, estimatedProgress)));
    }
  }

  /**
   * Reset progress reporting state
   */
  reset(): void {
    this.lastReportedFrameCount = 0;
    this.lastReportedSampleCount = 0;
  }
}
