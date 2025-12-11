/**
 * Type definitions for the create page
 * Centralized type definitions following TypeScript best practices
 */

import { Story, AppState } from '@/types';

/**
 * Input for story generation
 */
export interface StoryGenerationInput {
  type: 'text' | 'audio';
  data: string;
  mimeType?: string;
  file?: File;
  styleId?: string;
  context?: string;
  useQueue?: boolean; // Option to use queue for async processing
}

/**
 * Handler for story generation
 */
export type StoryGenerationHandler = (input: StoryGenerationInput) => void | Promise<void>;

/**
 * Story generation state
 */
export interface StoryGenerationState {
  appState: import('@/types').AppState;
  story: Story | null;
  loadingStatus: string;
  loadingProgress: number;
  error: string | null;
}

/**
 * Job polling options
 */
export interface JobPollingOptions {
  onProgress?: (progress: number, message: string) => void;
  onSuccess?: (story: Story) => void;
  onError?: (error: string) => void;
}

/**
 * App state machine options
 */
export interface AppStateMachineOptions {
  initialAppState: import('@/types').AppState;
  isInitialized: boolean;
  currentAppState: import('@/types').AppState;
  onStateChange: (newState: import('@/types').AppState) => void;
}
