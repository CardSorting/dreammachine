/**
 * Video Generation Service
 * Exports for video generation functionality
 * 
 * ⚠️ IMPORTANT: VideoGenerationOrchestrator is server-only due to GeminiService dependencies.
 * Use through server actions or API routes, not directly in client components.
 */

// Video generation orchestrator (server-side)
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
