/**
 * Progress Adapter
 * Adapters for bridging different progress reporting systems
 * Follows the Adapter pattern for DRY compliance
 * 
 * @module services/shared/progress/ProgressAdapter
 */

import type { IProgressReporter, ProgressCallback } from './UnifiedProgressReporter';

/**
 * Stage configuration for multi-stage progress
 */
export interface StageConfig {
  name: string;
  weight: number; // Relative weight for progress calculation
  progressMin: number;
  progressMax: number;
}

/**
 * Throttled progress options
 */
export interface ThrottledProgressOptions {
  minInterval?: number; // Minimum interval between updates (ms)
  forceCompleteUpdate?: boolean; // Always send 100% updates
}

/**
 * Progress Adapter
 * Adapts different progress sources to IProgressReporter interface
 */
export class ProgressAdapter implements IProgressReporter {
  private currentStage: string | null = null;
  private stageProgress: Map<string, number> = new Map();
  private lastUpdateTime: number = 0;
  private minInterval: number;
  
  constructor(
    private readonly target: IProgressReporter,
    private readonly stages?: StageConfig[],
    options: ThrottledProgressOptions = {}
  ) {
    this.minInterval = options.minInterval ?? 50;
    
    // Initialize stage progress
    if (stages) {
      for (const stage of stages) {
        this.stageProgress.set(stage.name, 0);
      }
    }
  }
  
  /**
   * Update progress
   */
  update(stage: string, progress: number, message?: string): void {
    // Throttle updates
    const now = Date.now();
    if (now - this.lastUpdateTime < this.minInterval && progress < 100) {
      return;
    }
    this.lastUpdateTime = now;
    
    this.currentStage = stage;
    this.stageProgress.set(stage, progress);
    
    // Calculate overall progress if we have stage configs
    let overallProgress = progress;
    if (this.stages) {
      overallProgress = this.calculateOverallProgress(stage, progress);
    }
    
    this.target.update(stage, overallProgress, message);
  }
  
  /**
   * Mark as complete
   */
  complete(message?: string): void {
    this.target.complete(message);
  }
  
  /**
   * Report error
   */
  error(error: string | Error): void {
    this.target.error(error);
  }
  
  /**
   * Calculate overall progress across all stages
   */
  private calculateOverallProgress(currentStage: string, stageProgress: number): number {
    if (!this.stages) return stageProgress;
    
    const stage = this.stages.find(s => s.name === currentStage);
    if (!stage) return stageProgress;
    
    // Map stage progress to overall progress
    const range = stage.progressMax - stage.progressMin;
    return stage.progressMin + (stageProgress / 100) * range;
  }
  
  /**
   * Create a child adapter for a specific stage
   */
  createStageAdapter(stageName: string): IProgressReporter {
    return {
      update: (_, progress, message) => {
        this.update(stageName, progress, message);
      },
      complete: (message) => {
        this.update(stageName, 100, message);
      },
      error: (error) => {
        this.error(error);
      },
    };
  }
}

/**
 * Create a progress adapter
 */
export function createProgressAdapter(
  target: IProgressReporter,
  stages?: StageConfig[],
  options?: ThrottledProgressOptions
): ProgressAdapter {
  return new ProgressAdapter(target, stages, options);
}

/**
 * Wrap a simple callback into IProgressReporter
 */
export function wrapProgressCallback(
  callback: ProgressCallback,
  onError?: (error: string) => void
): IProgressReporter {
  return {
    update: (stage, progress, message) => {
      callback(message || stage, progress);
    },
    complete: (message) => {
      callback(message || 'Complete', 100);
    },
    error: (error) => {
      const msg = error instanceof Error ? error.message : error;
      if (onError) {
        onError(msg);
      } else {
        callback(`Error: ${msg}`, 0);
      }
    },
  };
}

/**
 * Create throttled progress reporter
 */
export function createThrottledProgress(
  target: IProgressReporter,
  options: ThrottledProgressOptions = {}
): IProgressReporter {
  const minInterval = options.minInterval ?? 100;
  const forceCompleteUpdate = options.forceCompleteUpdate ?? true;
  
  let lastUpdateTime = 0;
  let lastProgress = 0;
  
  return {
    update: (stage, progress, message) => {
      const now = Date.now();
      const shouldUpdate = 
        now - lastUpdateTime >= minInterval ||
        (forceCompleteUpdate && progress >= 100) ||
        Math.abs(progress - lastProgress) >= 5; // Also update on significant changes
      
      if (shouldUpdate) {
        lastUpdateTime = now;
        lastProgress = progress;
        target.update(stage, progress, message);
      }
    },
    complete: (message) => {
      target.complete(message);
    },
    error: (error) => {
      target.error(error);
    },
  };
}

/**
 * Create stage-aware progress reporter
 * Maps stage progress (0-100) to overall progress based on stage configs
 */
export function createStageAwareProgress(
  target: IProgressReporter,
  stages: StageConfig[]
): {
  reporter: IProgressReporter;
  setStage: (stageName: string) => void;
  updateStageProgress: (progress: number, message?: string) => void;
} {
  let currentStage: StageConfig | null = null;
  
  const reporter: IProgressReporter = {
    update: (stage, progress, message) => {
      const stageConfig = stages.find(s => s.name === stage);
      if (stageConfig) {
        currentStage = stageConfig;
        const range = stageConfig.progressMax - stageConfig.progressMin;
        const overallProgress = stageConfig.progressMin + (progress / 100) * range;
        target.update(stage, overallProgress, message);
      } else {
        target.update(stage, progress, message);
      }
    },
    complete: (message) => {
      target.complete(message);
    },
    error: (error) => {
      target.error(error);
    },
  };
  
  return {
    reporter,
    setStage: (stageName: string) => {
      const stageConfig = stages.find(s => s.name === stageName);
      if (stageConfig) {
        currentStage = stageConfig;
        target.update(stageName, stageConfig.progressMin, `Starting ${stageName}...`);
      }
    },
    updateStageProgress: (progress: number, message?: string) => {
      if (currentStage) {
        reporter.update(currentStage.name, progress, message);
      }
    },
  };
}
