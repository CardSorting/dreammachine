/**
 * Unified hook for the create page
 * Combines all create page logic into a single, cohesive hook
 * Follows the facade pattern for simplified API
 * 
 * Optimized with memoization to prevent unnecessary re-renders.
 * All returned values are stable references unless their dependencies change.
 */

import { useMemo, useCallback } from 'react';
import { AppState } from '@/types';
import { useAppInitialization } from '@/hooks/useAppInitialization';
import { useCreatePageAuth } from './useCreatePageAuth';
import { useStoryGeneration } from './useStoryGeneration';
import { useAppStateMachine } from './useAppStateMachine';

/**
 * Unified hook that combines all create page logic
 * Provides a clean, simple API for the create page component
 * 
 * @returns An object containing all state and actions needed by the create page
 * 
 * @example
 * ```tsx
 * const {
 *   isLoading,
 *   appState,
 *   story,
 *   generateStory,
 *   resetStory,
 * } = useCreatePage();
 * ```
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

  // Computed state - memoized to prevent unnecessary recalculations
  const isLoading = useMemo(
    () => !isInitialized || authLoading,
    [isInitialized, authLoading]
  );

  // Memoize return object to maintain stable reference
  // Only creates new object when dependencies actually change
  return useMemo(
    () => ({
      // State
      isLoading,
      isAuthenticated,
      appState: storyGeneration.appState,
      story: storyGeneration.story,
      loadingStatus: storyGeneration.loadingStatus,
      loadingProgress: storyGeneration.loadingProgress,
      error: storyGeneration.error,

      // Actions (these are already memoized by their respective hooks)
      generateStory: storyGeneration.generateStory,
      resetStory: storyGeneration.resetStory,
      handleApiKeySuccess,
    }),
    [
      isLoading,
      isAuthenticated,
      storyGeneration.appState,
      storyGeneration.story,
      storyGeneration.loadingStatus,
      storyGeneration.loadingProgress,
      storyGeneration.error,
      storyGeneration.generateStory,
      storyGeneration.resetStory,
      handleApiKeySuccess,
    ]
  );
}
