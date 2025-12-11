/**
 * State machine hook for managing app state transitions
 * Provides type-safe state management following state machine patterns
 */

import { useCallback, useEffect } from 'react';
import { AppState } from '@/types';
import type { AppStateMachineOptions } from '../types';

/**
 * Hook to manage app state synchronization
 * Handles the complex logic of syncing initial state with current state
 */
export function useAppStateMachine({
  initialAppState,
  isInitialized,
  currentAppState,
  onStateChange,
}: AppStateMachineOptions) {
  /**
   * Sync initial state when initialization completes
   * Only sync if we're in INPUT or API_KEY_SELECT state to avoid interrupting user flow
   */
  useEffect(() => {
    if (!isInitialized) return;

    const shouldSync =
      (currentAppState === AppState.INPUT ||
        currentAppState === AppState.API_KEY_SELECT) &&
      currentAppState !== initialAppState;

    if (shouldSync) {
      onStateChange(initialAppState);
    }
  }, [isInitialized, initialAppState, currentAppState, onStateChange]);

  const handleApiKeySuccess = useCallback(() => {
    onStateChange(AppState.INPUT);
  }, [onStateChange]);

  return {
    handleApiKeySuccess,
  };
}
