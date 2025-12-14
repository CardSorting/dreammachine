/**
 * Public exports for the create page module
 * Provides clean imports for components, hooks, utilities, and types
 * 
 * All exports are organized by category for better discoverability:
 * - Components: React components for the create page
 * - Hooks: Custom React hooks for state management and business logic
 * - Types: TypeScript type definitions
 * - Constants: Configuration constants
 * - Utils: Utility functions and helpers
 * - Error utilities: Centralized error handling
 * - Query keys: React Query key factories
 */

// ============================================================================
// Components
// ============================================================================

export { CreatePageLayout } from './components/CreatePageLayout';
export type { CreatePageLayoutProps } from './components/CreatePageLayout';

export { CreatePageContent } from './components/CreatePageContent';
export type { CreatePageContentProps } from './components/CreatePageContent';

export { CreatePageErrorState } from './components/CreatePageErrorState';
export type { CreatePageErrorStateProps } from './components/CreatePageErrorState';

export { CreatePageLoadingState } from './components/CreatePageLoadingState';

// State component registry (for advanced usage)
export { renderStateComponent, STATE_COMPONENT_REGISTRY } from './components/stateComponentRegistry';
export type { StateComponentProps } from './components/stateComponentRegistry';

// ============================================================================
// Hooks
// ============================================================================

// Main facade hook (recommended for most use cases)
export { useCreatePage } from './hooks/useCreatePage';

// Video generation hooks (current implementation)
export { useVideoGeneration } from './hooks/useVideoGeneration';
export { useVideoGenerationState } from './hooks/useVideoGenerationState';

// Individual hooks (for advanced usage or custom compositions)
export { useAppStateMachine } from './hooks/useAppStateMachine';
export { useCreatePageAuth } from './hooks/useCreatePageAuth';
export { useErrorBoundary } from './hooks/useErrorBoundary';

// Legacy hooks (deprecated - use useVideoGeneration instead)
// @deprecated
export { useJobStatusQuery } from './hooks/useJobStatusQuery';
// @deprecated
export { useStoryGeneration } from './hooks/useStoryGeneration';
// @deprecated
export { useStoryGenerationMutation } from './hooks/useStoryGenerationMutation';
// @deprecated
export { useStoryGenerationState } from './hooks/useStoryGenerationState';

// ============================================================================
// Types
// ============================================================================

export type {
  StoryGenerationInput,
  TextStoryGenerationInput,
  AudioStoryGenerationInput,
  StoryGenerationHandler,
  StoryGenerationState,
  AppStateMachineOptions,
  StoryGenerationMutationResult,
  StateTransitionResult,
  JobId,
  StoryId,
  AudioId,
} from './types';

// ============================================================================
// Type Utilities
// ============================================================================

export {
  createJobId,
  createStoryId,
  createAudioId,
  isJobId,
  isStoryId,
  isAudioId,
} from './types';

// ============================================================================
// Constants
// ============================================================================

export {
  POLLING_INTERVAL_MS,
  INITIAL_PROGRESS,
  COMPLETE_PROGRESS,
  MIN_TEXT_LENGTH,
  LOADING_MESSAGES,
  ERROR_MESSAGES,
  AUTH_REDIRECT_PATH,
  ANIMATION_CLASSES,
} from './constants';

// ============================================================================
// Utilities
// ============================================================================

// Story generation utilities
export {
  generateAudioId,
  saveAudioIfPresent,
  attachStoryMetadata,
} from './utils/storyGenerationUtils';

// Validation utilities
export {
  validateStoryInput,
  isInputReady,
  isAudioFileReady,
} from './utils/validation';

// Note: MIN_TEXT_LENGTH is exported from constants, not validation

// State selectors
export {
  isProcessingState,
  isErrorState,
  isViewingState,
  isInputState,
  isApiKeySelectState,
  selectStory,
  selectError,
  isGenerating,
  isGenerationComplete,
} from './utils/stateSelectors';

// Error utilities
export {
  formatErrorMessage,
  logError,
  createErrorHandler,
} from './utils/errorUtils';

// ============================================================================
// React Query
// ============================================================================

// Query keys
export { jobStatusKeys, storyGenerationKeys } from './utils/queryKeys';
