/**
 * Unified hook for the create page
 * Combines all create page logic into a single, cohesive hook
 * Follows the facade pattern for simplified API
 */

import { useMemo } from 'react';
import { AppState } from '@/types';
import { useAppInitialization } from '@/hooks/useAppInitialization';
import { useCreatePageAuth } from './useCreatePageAuth';
import { useStoryGeneration } from './useStoryGeneration';
import { useAppStateMachine } from './useAppStateMachine';

/**
 * Unified hook that combines all create page logic
 * Provides a clean, simple API for the create page component
 */
export function useCreatePage() {
  // Authentication
  const { authLoading, isAuthenticated } = useCreatePageAuth();

  // App initialization
  const { initialAppState, isInitialized } = useAppInitialization();

  // Story generation
  const storyGeneration = useStoryGeneration(initialAppState);

  // State machine for app state transitions
  const { handleApiKeySuccess } = useAppStateMachine({
    initialAppState,
    isInitialized,
    currentAppState: storyGeneration.appState,
    onStateChange: storyGeneration.setAppState,
  });

  // Computed state
  const isLoading = useMemo(
    () => !isInitialized || authLoading,
    [isInitialized, authLoading]
  );

  return {
    // State
    isLoading,
    isAuthenticated,
    appState: storyGeneration.appState,
    story: storyGeneration.story,
    loadingStatus: storyGeneration.loadingStatus,
    loadingProgress: storyGeneration.loadingProgress,
    error: storyGeneration.error,

    // Actions
    generateStory: storyGeneration.generateStory,
    resetStory: storyGeneration.resetStory,
    handleApiKeySuccess,
  };
}
