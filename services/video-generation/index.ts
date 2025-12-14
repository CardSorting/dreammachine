/**
 * Video Generation Service
 * Exports for video generation functionality
 * 
 * ⚠️ IMPORTANT: This module exports both server-only and client-safe code.
 * 
 * For client-side code, use '@/services/video-generation/client' instead.
 * This ensures server-only code (VideoGenerationOrchestrator) is never bundled into client.
 * 
 * Server-side code (actions, API routes) can import from this file.
 */

// Video generation orchestrator (server-side only)
// ⚠️ DO NOT IMPORT IN CLIENT CODE - Use '@/services/video-generation/client' instead
export { VideoGenerationOrchestrator, createVideoGenerationOrchestrator } from './VideoGenerationOrchestrator';
export type { VideoGenerationOrchestratorOptions } from './VideoGenerationOrchestrator';

// Video generation coordinator (client-side)
export { VideoGenerationCoordinator, createVideoGenerationCoordinator } from './VideoGenerationCoordinator';
export type { VideoGenerationCoordinatorOptions } from './VideoGenerationCoordinator';

// Progress reporting
export { VideoGenerationProgressReporter, VideoGenerationStage } from './progress/VideoGenerationProgressReporter';
export type { ProgressAggregation } from './progress/VideoGenerationProgressReporter';

// Configuration
export { getVideoGenerationConfig, setVideoGenerationConfig, resetVideoGenerationConfig } from './config/VideoGenerationConfig';
export type { VideoGenerationConfig } from './config/VideoGenerationConfig';

// Flow constants (unified stage definitions)
export {
  FLOW_STAGES,
  PROGRESS_THRESHOLDS,
  FLOW_MESSAGES,
  STATE_TRANSITIONS,
  STAGE_TO_APP_STATE,
  getStageForProgress,
  getAppStateForProgress,
  calculateTotalProgress,
  isValidTransition,
} from './flowConstants';

// Re-export unified image generation types
export type { ImageGenerationStats } from '../image-generation/core/UnifiedImageGenerationOrchestrator';

// Types (client-safe)
export type {
  VideoGenerationInput,
  StoryGenerationResult,
  VideoGenerationResult,
  VideoGenerationOptions,
} from './types';

// Adapter functions
export { adaptStoryGenerationInputToVideoGenerationInput } from './types';
