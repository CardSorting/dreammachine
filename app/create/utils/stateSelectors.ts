/**
 * State selectors for the create page
 * Provides computed state values following selector pattern
 * 
 * These selectors are pure functions that can be memoized for performance.
 * Use with useMemo in components for optimal re-render behavior.
 */

import { AppState, Story } from '@/types';
import type { StoryGenerationState } from '../types';

/**
 * Selector to check if the app is in a loading state
 */
export function isProcessingState(appState: AppState): boolean {
  return appState === AppState.PROCESSING_TEXT || appState === AppState.PROCESSING_IMAGES;
}

/**
 * Selector to check if the app is in an error state
 */
export function isErrorState(appState: AppState): boolean {
  return appState === AppState.ERROR;
}

/**
 * Selector to check if the app is in a viewing state (video ready)
 */
export function isViewingState(appState: AppState): boolean {
  return appState === AppState.VIDEO_READY;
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
 * Selector to check if story generation is in progress
 */
export function isGenerating(state: StoryGenerationState): boolean {
  return isProcessingState(state.appState) && state.loadingProgress < 100;
}

/**
 * Selector to check if story generation is complete
 */
export function isGenerationComplete(state: StoryGenerationState): boolean {
  return isViewingState(state.appState) && state.story !== null;
}
