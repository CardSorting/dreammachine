/**
 * State selectors for the create page
 * Provides computed state values following selector pattern
 * 
 * These selectors are pure functions that can be memoized for performance.
 * Use with useMemo in components for optimal re-render behavior.
 * 
 * @see docs/CREATE_TO_VIDEO_FLOW.md for state flow documentation
 */

import { AppState, Story } from '@/types';
import type { StoryGenerationState } from '../types';

/**
 * Selector to check if the app is in a processing/generating state
 * Includes both legacy states and current GENERATING_VIDEO state
 */
export function isProcessingState(appState: AppState): boolean {
  return (
    appState === AppState.GENERATING_VIDEO ||
    appState === AppState.PROCESSING_TEXT || // Legacy
    appState === AppState.PROCESSING_IMAGES   // Legacy
  );
}

/**
 * Selector to check if the app is generating video
 */
export function isGeneratingVideoState(appState: AppState): boolean {
  return appState === AppState.GENERATING_VIDEO;
}

/**
 * Selector to check if the app is in an error state
 */
export function isErrorState(appState: AppState): boolean {
  return appState === AppState.ERROR;
}

/**
 * Selector to check if the video is ready (viewing state)
 */
export function isVideoReadyState(appState: AppState): boolean {
  return appState === AppState.VIDEO_READY;
}

/**
 * Alias for isVideoReadyState for backwards compatibility
 * @deprecated Use isVideoReadyState instead
 */
export function isViewingState(appState: AppState): boolean {
  return isVideoReadyState(appState);
}

/**
 * Selector to check if the app is ready for input
 */
export function isInputState(appState: AppState): boolean {
  return appState === AppState.INPUT;
}

/**
 * Selector to check if the app is showing API key selection
 */
export function isApiKeySelectState(appState: AppState): boolean {
  return appState === AppState.API_KEY_SELECT;
}

/**
 * Selector to get the current story if available
 */
export function selectStory(state: StoryGenerationState): Story | null {
  return state.story;
}

/**
 * Selector to get the current error if available
 */
export function selectError(state: StoryGenerationState): string | null {
  return state.error;
}

/**
 * Selector to check if video generation is in progress
 */
export function isGenerating(state: StoryGenerationState): boolean {
  return isProcessingState(state.appState) && state.loadingProgress < 100;
}

/**
 * Selector to check if video generation is complete
 */
export function isGenerationComplete(state: StoryGenerationState): boolean {
  return isVideoReadyState(state.appState) && state.story !== null;
}
