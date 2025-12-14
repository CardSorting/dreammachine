/**
 * Unified Flow Constants
 * Centralized definitions for the video generation flow
 * Single source of truth for stages, progress thresholds, and messages
 * 
 * @module services/video-generation/flowConstants
 */

import { AppState } from '../../types';
import { VideoGenerationStage } from './progress/VideoGenerationProgressReporter';

// ============================================================================
// Stage Definitions
// ============================================================================

/**
 * Flow stages with their progress ranges and metadata
 */
export const FLOW_STAGES = {
  [VideoGenerationStage.AUDIO_ANALYSIS]: {
    name: 'Audio Analysis',
    description: 'Analyzing audio and generating story structure',
    progressMin: 0,
    progressMax: 10,
    location: 'server',
    appState: AppState.GENERATING_VIDEO,
  },
  [VideoGenerationStage.IMAGE_GENERATION]: {
    name: 'Image Generation',
    description: 'Creating illustrations for your story',
    progressMin: 10,
    progressMax: 50,
    location: 'server',
    appState: AppState.GENERATING_VIDEO,
  },
  [VideoGenerationStage.VIDEO_RENDERING]: {
    name: 'Video Rendering',
    description: 'Assembling video with images and audio',
    progressMin: 50,
    progressMax: 100,
    location: 'client',
    appState: AppState.GENERATING_VIDEO,
  },
  [VideoGenerationStage.COMPLETE]: {
    name: 'Complete',
    description: 'Video generation complete',
    progressMin: 100,
    progressMax: 100,
    location: 'client',
    appState: AppState.VIDEO_READY,
  },
  [VideoGenerationStage.ERROR]: {
    name: 'Error',
    description: 'An error occurred',
    progressMin: 0,
    progressMax: 0,
    location: 'any',
    appState: AppState.ERROR,
  },
} as const;

// ============================================================================
// Progress Thresholds
// ============================================================================

/**
 * Progress thresholds for each stage
 * These values define when the flow transitions from one stage to another
 */
export const PROGRESS_THRESHOLDS = {
  AUDIO_ANALYSIS: 10,   // 0-10%: Audio analysis on server
  IMAGE_GENERATION: 50, // 10-50%: Image generation on server  
  VIDEO_RENDERING: 100, // 50-100%: Video rendering on client
} as const;

// ============================================================================
// Status Messages
// ============================================================================

/**
 * Status messages for each stage
 */
export const FLOW_MESSAGES = {
  // Audio Analysis
  ANALYZING_AUDIO: 'Listening to your audio...',
  GENERATING_STORY: 'Generating story structure...',
  
  // Image Generation
  GENERATING_IMAGES: 'Creating illustrations...',
  IMAGES_PROGRESS: (current: number, total: number) => 
    `Generated ${current}/${total} images...`,
  
  // Video Rendering
  PREPARING_VIDEO: 'Preparing video generation...',
  RENDERING_VIDEO: 'Rendering video...',
  VIDEO_PROGRESS: (percent: number) => 
    `Rendering video... ${Math.round(percent)}%`,
  
  // Complete
  COMPLETE: 'Video generation complete!',
  
  // Error
  ERROR_DEFAULT: 'An error occurred during video generation',
  ERROR_ABORTED: 'Video generation was cancelled',
} as const;

// ============================================================================
// AppState Mappings
// ============================================================================

/**
 * Maps AppState to valid next states
 * Defines valid state transitions
 */
export const STATE_TRANSITIONS: Record<AppState, AppState[]> = {
  [AppState.API_KEY_SELECT]: [AppState.INPUT],
  [AppState.INPUT]: [AppState.GENERATING_VIDEO],
  [AppState.PROCESSING_TEXT]: [AppState.GENERATING_VIDEO, AppState.ERROR], // Legacy
  [AppState.PROCESSING_IMAGES]: [AppState.GENERATING_VIDEO, AppState.ERROR], // Legacy
  [AppState.GENERATING_VIDEO]: [AppState.VIDEO_READY, AppState.ERROR],
  [AppState.VIDEO_READY]: [AppState.INPUT],
  [AppState.ERROR]: [AppState.INPUT],
};

/**
 * Maps VideoGenerationStage to AppState
 */
export const STAGE_TO_APP_STATE: Record<VideoGenerationStage, AppState> = {
  [VideoGenerationStage.AUDIO_ANALYSIS]: AppState.GENERATING_VIDEO,
  [VideoGenerationStage.IMAGE_GENERATION]: AppState.GENERATING_VIDEO,
  [VideoGenerationStage.VIDEO_RENDERING]: AppState.GENERATING_VIDEO,
  [VideoGenerationStage.COMPLETE]: AppState.VIDEO_READY,
  [VideoGenerationStage.ERROR]: AppState.ERROR,
};

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get the stage for a given progress value
 */
export function getStageForProgress(progress: number): VideoGenerationStage {
  if (progress >= 100) {
    return VideoGenerationStage.COMPLETE;
  }
  if (progress < PROGRESS_THRESHOLDS.AUDIO_ANALYSIS) {
    return VideoGenerationStage.AUDIO_ANALYSIS;
  }
  if (progress < PROGRESS_THRESHOLDS.IMAGE_GENERATION) {
    return VideoGenerationStage.IMAGE_GENERATION;
  }
  return VideoGenerationStage.VIDEO_RENDERING;
}

/**
 * Get the AppState for a given progress value
 */
export function getAppStateForProgress(progress: number): AppState {
  const stage = getStageForProgress(progress);
  return STAGE_TO_APP_STATE[stage];
}

/**
 * Calculate total progress from stage progress
 * Maps stage-relative progress (0-100) to overall progress (0-100)
 */
export function calculateTotalProgress(
  stage: VideoGenerationStage, 
  stageProgress: number
): number {
  const stageInfo = FLOW_STAGES[stage];
  const range = stageInfo.progressMax - stageInfo.progressMin;
  return stageInfo.progressMin + (stageProgress / 100) * range;
}

/**
 * Check if a state transition is valid
 */
export function isValidTransition(from: AppState, to: AppState): boolean {
  return STATE_TRANSITIONS[from]?.includes(to) ?? false;
}
