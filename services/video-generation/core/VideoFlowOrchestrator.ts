/**
 * Video Flow Orchestrator
 * Centralized flow orchestration with atomic observability
 * 
 * Single entry point for the complete video generation flow
 * with built-in metrics, tracing, and progress reporting
 * 
 * @module services/video-generation/core/VideoFlowOrchestrator
 */

import type { Story } from '../../../types';
import type { StoryGenerationInput } from '../../../app/create/types';
import type { VideoGenerationResult } from '../types';
import { 
  createFlowObserver, 
  FlowObserver, 
  type FlowStage,
  getObservability,
} from '../../shared/observability';
import { createProgressAdapter, type StageConfig } from '../../shared/progress';
import { FLOW_STAGES, PROGRESS_THRESHOLDS, FLOW_MESSAGES } from '../flowConstants';
import { VideoGenerationStage } from '../progress/VideoGenerationProgressReporter';

// ============================================================================
// Types
// ============================================================================

/**
 * Flow execution options
 */
export interface VideoFlowOptions {
  /** Progress callback */
  onProgress?: (stage: string, progress: number, message?: string) => void;
  /** Abort signal */
  signal?: AbortSignal;
  /** Use queue for image generation */
  useQueue?: boolean;
  /** Enable observability (metrics, tracing) */
  enableObservability?: boolean;
}

/**
 * Flow execution context
 */
export interface FlowContext {
  flowId: string;
  startTime: number;
  observer: FlowObserver;
  abortSignal?: AbortSignal;
}

/**
 * Stage executor function type
 */
export type StageExecutor<TInput, TOutput> = (
  input: TInput,
  context: FlowContext,
  updateProgress: (progress: number, message?: string) => void
) => Promise<TOutput>;

// ============================================================================
// Flow Stage Definitions
// ============================================================================

/**
 * Flow stages configuration for observability
 */
const FLOW_STAGE_CONFIG: FlowStage[] = [
  {
    name: VideoGenerationStage.AUDIO_ANALYSIS,
    displayName: 'Audio Analysis',
    progressMin: 0,
    progressMax: PROGRESS_THRESHOLDS.AUDIO_ANALYSIS,
  },
  {
    name: VideoGenerationStage.IMAGE_GENERATION,
    displayName: 'Image Generation',
    progressMin: PROGRESS_THRESHOLDS.AUDIO_ANALYSIS,
    progressMax: PROGRESS_THRESHOLDS.IMAGE_GENERATION,
  },
  {
    name: VideoGenerationStage.VIDEO_RENDERING,
    displayName: 'Video Rendering',
    progressMin: PROGRESS_THRESHOLDS.IMAGE_GENERATION,
    progressMax: PROGRESS_THRESHOLDS.VIDEO_RENDERING,
  },
];

// ============================================================================
// Video Flow Orchestrator
// ============================================================================

/**
 * Video Flow Orchestrator
 * Provides atomic observability for the video generation flow
 */
export class VideoFlowOrchestrator {
  private readonly observability = getObservability();
  
  /**
   * Execute the complete video generation flow
   */
  async execute(
    input: StoryGenerationInput,
    options: VideoFlowOptions = {}
  ): Promise<VideoGenerationResult> {
    const {
      onProgress,
      signal,
      useQueue = true,
      enableObservability = true,
    } = options;
    
    // Create flow observer for observability
    const observer = createFlowObserver(
      'video-generation',
      FLOW_STAGE_CONFIG,
      onProgress
    );
    
    // Create flow context
    const context: FlowContext = {
      flowId: this.generateFlowId(),
      startTime: Date.now(),
      observer,
      abortSignal: signal,
    };
    
    // Start observing the flow
    if (enableObservability) {
      observer.startFlow({
        inputType: input.type,
        styleId: input.styleId,
        hasContext: !!input.context,
      });
    }
    
    try {
      // Validate input
      this.validateInput(input);
      
      // Stage 1: Server-side (audio analysis + image generation)
      const serverResult = await this.executeServerPhase(input, context, {
        useQueue,
      });
      
      // Stage 2: Client-side (video rendering)
      const videoResult = await this.executeClientPhase(serverResult.story, context);
      
      // Complete the flow
      if (enableObservability) {
        observer.completeFlow({
          duration: Date.now() - context.startTime,
          success: true,
        });
      }
      
      return videoResult;
    } catch (error) {
      // Fail the flow
      if (enableObservability) {
        observer.failFlow(error instanceof Error ? error : new Error(String(error)));
      }
      throw error;
    }
  }
  
  /**
   * Execute server-side phase (audio analysis + image generation)
   */
  private async executeServerPhase(
    input: StoryGenerationInput,
    context: FlowContext,
    options: { useQueue: boolean }
  ): Promise<{ story: Story }> {
    const { observer } = context;
    
    // This would normally call the server action
    // For now, we're documenting the pattern
    return observer.executeStage(
      VideoGenerationStage.AUDIO_ANALYSIS,
      async (updateProgress) => {
        // Audio analysis phase
        updateProgress(50, FLOW_MESSAGES.ANALYZING_AUDIO);
        
        // The actual implementation would call:
        // const result = await generateVideoFromAudioAction(input);
        
        throw new Error('Server phase must be called via server action');
      },
      { inputType: input.type }
    );
  }
  
  /**
   * Execute client-side phase (video rendering)
   */
  private async executeClientPhase(
    story: Story,
    context: FlowContext
  ): Promise<VideoGenerationResult> {
    const { observer } = context;
    
    return observer.executeStage(
      VideoGenerationStage.VIDEO_RENDERING,
      async (updateProgress) => {
        // The actual implementation would call:
        // const videoService = createVideoExportService({ onProgress: updateProgress });
        // return videoService.exportStory(story);
        
        throw new Error('Client phase requires VideoExportService');
      },
      { storyId: story.id }
    );
  }
  
  /**
   * Validate input
   */
  private validateInput(input: StoryGenerationInput): void {
    if (input.type !== 'audio') {
      throw new Error('Only audio input is supported');
    }
    
    if (!input.file || !input.mimeType || !input.data) {
      throw new Error('Audio input requires file, mimeType, and data');
    }
  }
  
  /**
   * Generate unique flow ID
   */
  private generateFlowId(): string {
    return `flow-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Create a video flow orchestrator
 */
export function createVideoFlowOrchestrator(): VideoFlowOrchestrator {
  return new VideoFlowOrchestrator();
}

// ============================================================================
// Flow Execution Utilities
// ============================================================================

/**
 * Execute a flow with automatic observability
 * 
 * @example
 * ```typescript
 * const result = await executeVideoFlow(input, {
 *   onProgress: (stage, progress, message) => {
 *     console.log(`${stage}: ${progress}% - ${message}`);
 *   },
 * });
 * ```
 */
export async function executeVideoFlow(
  input: StoryGenerationInput,
  options?: VideoFlowOptions
): Promise<VideoGenerationResult> {
  const orchestrator = createVideoFlowOrchestrator();
  return orchestrator.execute(input, options);
}
