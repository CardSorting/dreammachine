/**
 * Video Generation Progress Reporter
 * Aggregates progress across server and client phases
 * Provides consistent stage mapping for video generation flow
 * 
 * @module services/video-generation/progress/VideoGenerationProgressReporter
 */

import type { IProgressReporter } from '../../shared/progress/UnifiedProgressReporter';
import { getVideoGenerationConfig } from '../config/VideoGenerationConfig';

/**
 * Video generation progress stages
 */
export enum VideoGenerationStage {
  AUDIO_ANALYSIS = 'audio-analysis',
  IMAGE_GENERATION = 'image-generation',
  VIDEO_RENDERING = 'video-rendering',
  COMPLETE = 'complete',
  ERROR = 'error',
}

/**
 * Progress aggregation result
 */
export interface ProgressAggregation {
  stage: VideoGenerationStage;
  progress: number; // 0-100
  message: string;
}

/**
 * Video generation progress reporter
 * Aggregates progress from multiple phases into unified progress
 */
export class VideoGenerationProgressReporter implements IProgressReporter {
  private currentStage: VideoGenerationStage = VideoGenerationStage.AUDIO_ANALYSIS;
  private stageProgress: Map<VideoGenerationStage, number> = new Map();
  private config = getVideoGenerationConfig();

  constructor(
    private readonly baseReporter: IProgressReporter,
    private readonly onAggregatedProgress?: (aggregation: ProgressAggregation) => void
  ) {
    // Initialize stage progress
    this.stageProgress.set(VideoGenerationStage.AUDIO_ANALYSIS, 0);
    this.stageProgress.set(VideoGenerationStage.IMAGE_GENERATION, 0);
    this.stageProgress.set(VideoGenerationStage.VIDEO_RENDERING, 0);
  }

  /**
   * Update progress for a specific stage
   */
  update(stage: string, progress: number, message?: string): void {
    // Map stage string to enum
    const mappedStage = this.mapStage(stage);
    this.currentStage = mappedStage;
    
    // Update stage progress
    this.stageProgress.set(mappedStage, progress);
    
    // Calculate aggregated progress
    const aggregated = this.calculateAggregatedProgress(mappedStage, progress);
    
    // Forward to base reporter
    this.baseReporter.update(stage, aggregated.progress, aggregated.message);
    
    // Call aggregated progress callback if provided
    if (this.onAggregatedProgress) {
      this.onAggregatedProgress(aggregated);
    }
  }

  /**
   * Mark progress as complete
   */
  complete(message?: string): void {
    this.currentStage = VideoGenerationStage.COMPLETE;
    this.stageProgress.set(VideoGenerationStage.VIDEO_RENDERING, 100);
    
    const aggregated: ProgressAggregation = {
      stage: VideoGenerationStage.COMPLETE,
      progress: 100,
      message: message || 'Video generation complete',
    };
    
    this.baseReporter.complete(aggregated.message);
    
    if (this.onAggregatedProgress) {
      this.onAggregatedProgress(aggregated);
    }
  }

  /**
   * Report an error
   */
  error(error: string | Error): void {
    this.currentStage = VideoGenerationStage.ERROR;
    const errorMessage = error instanceof Error ? error.message : error;
    
    const aggregated: ProgressAggregation = {
      stage: VideoGenerationStage.ERROR,
      progress: this.calculateAggregatedProgress(this.currentStage, 0).progress,
      message: `Error: ${errorMessage}`,
    };
    
    this.baseReporter.error(error);
    
    if (this.onAggregatedProgress) {
      this.onAggregatedProgress(aggregated);
    }
  }

  /**
   * Get current progress aggregation
   */
  getCurrentProgress(): ProgressAggregation {
    const stageProgress = this.stageProgress.get(this.currentStage) || 0;
    return this.calculateAggregatedProgress(this.currentStage, stageProgress);
  }

  /**
   * Calculate aggregated progress across all stages
   */
  private calculateAggregatedProgress(
    stage: VideoGenerationStage,
    stageProgress: number
  ): ProgressAggregation {
    const { progressStages } = this.config;
    
    let totalProgress = 0;
    let message = '';
    
    switch (stage) {
      case VideoGenerationStage.AUDIO_ANALYSIS:
        // 0-10%: Audio analysis
        totalProgress = (stageProgress / 100) * progressStages.audioAnalysis;
        message = 'Analyzing audio and generating story structure...';
        break;
        
      case VideoGenerationStage.IMAGE_GENERATION:
        // 10-50%: Image generation
        const imageRange = progressStages.imageGeneration - progressStages.audioAnalysis;
        totalProgress = progressStages.audioAnalysis + (stageProgress / 100) * imageRange;
        message = `Generating images... ${Math.round(stageProgress)}%`;
        break;
        
      case VideoGenerationStage.VIDEO_RENDERING:
        // 50-100%: Video rendering
        const videoRange = progressStages.videoRendering - progressStages.imageGeneration;
        totalProgress = progressStages.imageGeneration + (stageProgress / 100) * videoRange;
        message = `Rendering video... ${Math.round(stageProgress)}%`;
        break;
        
      case VideoGenerationStage.COMPLETE:
        totalProgress = 100;
        message = 'Video generation complete';
        break;
        
      case VideoGenerationStage.ERROR:
        // Keep current progress on error
        totalProgress = this.getCurrentProgress().progress;
        message = 'Video generation error';
        break;
    }
    
    return {
      stage,
      progress: Math.round(totalProgress),
      message,
    };
  }

  /**
   * Map stage string to enum
   */
  private mapStage(stage: string): VideoGenerationStage {
    switch (stage) {
      case 'audio-analysis':
        return VideoGenerationStage.AUDIO_ANALYSIS;
      case 'image-generation':
      case 'generating':
        return VideoGenerationStage.IMAGE_GENERATION;
      case 'video-rendering':
      case 'rendering':
        return VideoGenerationStage.VIDEO_RENDERING;
      case 'complete':
        return VideoGenerationStage.COMPLETE;
      case 'error':
        return VideoGenerationStage.ERROR;
      default:
        return this.currentStage; // Keep current stage if unknown
    }
  }
}
