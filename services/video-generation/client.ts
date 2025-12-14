/**
 * Client-Safe Video Generation Exports
 * Only exports that are safe for client-side use
 * 
 * This file ensures server-only code (like VideoGenerationOrchestrator)
 * is never bundled into client components.
 * 
 * @module services/video-generation/client
 */

// Video generation coordinator (client-side only)
export { VideoGenerationCoordinator, createVideoGenerationCoordinator } from './VideoGenerationCoordinator';
export type { VideoGenerationCoordinatorOptions } from './VideoGenerationCoordinator';

// Progress reporting (client-safe)
export { VideoGenerationProgressReporter, VideoGenerationStage } from './progress/VideoGenerationProgressReporter';
export type { ProgressAggregation } from './progress/VideoGenerationProgressReporter';

// Configuration (client-safe, read-only)
export { getVideoGenerationConfig } from './config/VideoGenerationConfig';
export type { VideoGenerationConfig } from './config/VideoGenerationConfig';

// Flow constants (client-safe)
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

// Types (client-safe)
export type {
  VideoGenerationInput,
  StoryGenerationResult,
  VideoGenerationResult,
  VideoGenerationOptions,
} from './types';

// Adapter functions (client-safe)
export { adaptStoryGenerationInputToVideoGenerationInput } from './types';
