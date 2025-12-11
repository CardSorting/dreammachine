/**
 * Public exports for the create page module
 * Provides clean imports for components and hooks
 */

// Components
export { CreatePageLayout } from './components/CreatePageLayout';
export { CreatePageContent } from './components/CreatePageContent';
export { CreatePageErrorState } from './components/CreatePageErrorState';
export { CreatePageLoadingState } from './components/CreatePageLoadingState';

// Hooks
export { useAppStateMachine } from './hooks/useAppStateMachine';
export { useCreatePageAuth } from './hooks/useCreatePageAuth';
export { useCreatePage } from './hooks/useCreatePage';
export { useErrorBoundary } from './hooks/useErrorBoundary';
export { useJobStatusQuery } from './hooks/useJobStatusQuery';
export { useStoryGeneration } from './hooks/useStoryGeneration';
export { useStoryGenerationMutation } from './hooks/useStoryGenerationMutation';
export { useStoryGenerationState } from './hooks/useStoryGenerationState';

// Types
export type {
  StoryGenerationInput,
  StoryGenerationHandler,
  StoryGenerationState,
  AppStateMachineOptions,
} from './types';

// Constants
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

// Utils
export {
  generateAudioId,
  saveAudioIfPresent,
  attachStoryMetadata,
} from './utils/storyGenerationUtils';

export {
  validateStoryInput,
  isInputReady,
} from './utils/validation';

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

// Query keys
export { jobStatusKeys, storyGenerationKeys } from './utils/queryKeys';
