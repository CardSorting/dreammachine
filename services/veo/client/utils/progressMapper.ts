/**
 * Progress mapping utility
 * Centralizes progress mapping logic for audio replacement operations
 */

import type { AudioReplacementProgressCallback } from '../../shared/types';
import type { AudioReplacementConfig } from '../config/audioReplacementConfig';

/**
 * Progress phase type
 */
export type ProgressPhase =
  | 'audioPrep'
  | 'videoDecode'
  | 'muxerSetup'
  | 'audioEncode'
  | 'videoEncode'
  | 'finalize';

/**
 * Maps progress from a sub-phase to the overall progress range
 */
export class ProgressMapper {
  private config: AudioReplacementConfig;

  constructor(config: AudioReplacementConfig) {
    this.config = config;
  }

  /**
   * Maps progress from a phase (0-1) to the overall progress (0-100)
   */
  mapPhaseProgress(
    phase: ProgressPhase,
    phaseProgress: number,
    onProgress?: AudioReplacementProgressCallback
  ): void {
    if (!onProgress) {
      return;
    }

    const phaseConfig = this.config.progress.phases[phase];
    const range = phaseConfig.end - phaseConfig.start;
    const mappedProgress = phaseConfig.start + phaseProgress * range;
    onProgress(Math.min(100, Math.max(0, mappedProgress)));
  }

  /**
   * Sets progress to the start of a phase
   */
  setPhaseStart(
    phase: ProgressPhase,
    onProgress?: AudioReplacementProgressCallback
  ): void {
    if (!onProgress) {
      return;
    }
    onProgress(this.config.progress.phases[phase].start);
  }

  /**
   * Sets progress to the end of a phase
   */
  setPhaseEnd(
    phase: ProgressPhase,
    onProgress?: AudioReplacementProgressCallback
  ): void {
    if (!onProgress) {
      return;
    }
    onProgress(this.config.progress.phases[phase].end);
  }

  /**
   * Creates a progress callback for a specific phase
   */
  createPhaseCallback(
    phase: ProgressPhase
  ): (progress: number) => void {
    return (progress: number) => {
      this.mapPhaseProgress(phase, progress);
    };
  }

  /**
   * Creates a progress callback for a specific phase with external callback
   */
  createPhaseCallbackWithExternal(
    phase: ProgressPhase,
    onProgress?: AudioReplacementProgressCallback
  ): (progress: number) => void {
    return (progress: number) => {
      this.mapPhaseProgress(phase, progress, onProgress);
    };
  }
}

/**
 * Maps progress from one range to another
 */
export function mapProgressRange(
  value: number,
  fromStart: number,
  fromEnd: number,
  toStart: number,
  toEnd: number
): number {
  if (fromStart === fromEnd) {
    return toStart;
  }
  const normalized = (value - fromStart) / (fromEnd - fromStart);
  return toStart + normalized * (toEnd - toStart);
}

/**
 * Clamps progress value to 0-100 range
 */
export function clampProgress(progress: number): number {
  return Math.min(100, Math.max(0, progress));
}
