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
import { useVideoGeneration } from './useVideoGeneration';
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

  // Video generation
  const videoGeneration = useVideoGeneration(initialAppState);

  // State machine for app state transitions
  const { handleApiKeySuccess } = useAppStateMachine({
    initialAppState,
    isInitialized,
    currentAppState: videoGeneration.appState,
    onStateChange: videoGeneration.setAppState,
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
      appState: videoGeneration.appState,
      videoResult: videoGeneration.videoResult,
      loadingStatus: videoGeneration.loadingStatus,
      loadingProgress: videoGeneration.loadingProgress,
      error: videoGeneration.error,

      // Actions (these are already memoized by their respective hooks)
      generateVideo: videoGeneration.generateVideo,
      resetVideo: videoGeneration.resetVideo,
      handleApiKeySuccess,
    }),
    [
      isLoading,
      isAuthenticated,
      videoGeneration.appState,
      videoGeneration.videoResult,
      videoGeneration.loadingStatus,
      videoGeneration.loadingProgress,
      videoGeneration.error,
      videoGeneration.generateVideo,
      videoGeneration.resetVideo,
      handleApiKeySuccess,
    ]
  );
}
