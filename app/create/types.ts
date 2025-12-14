/**
 * Type definitions for the create page
 * Centralized type definitions following TypeScript best practices
 * 
 * Includes branded types for type safety and discriminated unions
 * for better type inference and compile-time safety.
 * 
 * ## Type Relationship
 * 
 * UI Layer uses `StoryGenerationInput` (File-based, for form handling)
 * Service Layer uses `VideoGenerationInput` (Blob-based, for processing)
 * 
 * The `adaptStoryGenerationInputToVideoGenerationInput()` function in
 * `services/video-generation/types.ts` converts between them.
 * 
 * @see services/video-generation/types.ts for VideoGenerationInput
 * @see docs/CREATE_TO_VIDEO_FLOW.md for complete flow documentation
 */

import { Story, AppState } from '@/types';

/**
 * Branded type for job IDs
 * Prevents accidental mixing of different ID types
 */
export type JobId = string & { readonly __brand: 'JobId' };

/**
 * Branded type for story IDs
 * Prevents accidental mixing of different ID types
 */
export type StoryId = string & { readonly __brand: 'StoryId' };

/**
 * Branded type for audio IDs
 * Prevents accidental mixing of different ID types
 */
export type AudioId = string & { readonly __brand: 'AudioId' };

/**
 * Creates a branded JobId from a string
 * Use this when you have a validated job ID string
 */
export function createJobId(value: string): JobId {
  if (!value || typeof value !== 'string') {
    throw new Error('Invalid job ID: must be a non-empty string');
  }
  return value as JobId;
}

/**
 * Creates a branded StoryId from a string
 * Use this when you have a validated story ID string
 */
export function createStoryId(value: string): StoryId {
  if (!value || typeof value !== 'string') {
    throw new Error('Invalid story ID: must be a non-empty string');
  }
  return value as StoryId;
}

/**
 * Creates a branded AudioId from a string
 * Use this when you have a validated audio ID string
 */
export function createAudioId(value: string): AudioId {
  if (!value || typeof value !== 'string') {
    throw new Error('Invalid audio ID: must be a non-empty string');
  }
  return value as AudioId;
}

/**
 * Type guard to check if a string is a valid JobId
 */
export function isJobId(value: string): value is JobId {
  return typeof value === 'string' && value.length > 0;
}

/**
 * Type guard to check if a string is a valid StoryId
 */
export function isStoryId(value: string): value is StoryId {
  return typeof value === 'string' && value.length > 0;
}

/**
 * Type guard to check if a string is a valid AudioId
 */
export function isAudioId(value: string): value is AudioId {
  return typeof value === 'string' && value.length > 0;
}

/**
 * Input type for story generation
 * Uses discriminated union for better type safety
 */
export type StoryGenerationInputType = 'text' | 'audio';

/**
 * Discriminated union for story generation input
 * TypeScript can narrow types based on the 'type' field
 * 
 * This is the UI-layer type. For service-layer operations, this gets
 * converted to `VideoGenerationInput` via `adaptStoryGenerationInputToVideoGenerationInput()`.
 * 
 * @see services/video-generation/types.ts VideoGenerationInput
 */
export interface StoryGenerationInput {
  type: StoryGenerationInputType;
  data: string;                   // base64 encoded audio data
  mimeType?: string;              // MIME type of audio file
  file?: File;                    // Original audio file
  styleId?: string;               // Style ID for image generation
  context?: string;               // Additional context for story
  useQueue?: boolean;             // Option to use queue for async processing
}

/**
 * Text input variant (discriminated union member)
 */
export interface TextStoryGenerationInput extends StoryGenerationInput {
  type: 'text';
  file?: never;
  mimeType?: never;
}

/**
 * Audio input variant (discriminated union member)
 */
export interface AudioStoryGenerationInput extends StoryGenerationInput {
  type: 'audio';
  file: File;
  mimeType: string;
  data: string; // base64 encoded audio data
}

/**
 * Handler for story generation
 * Accepts StoryGenerationInput and returns void or Promise<void>
 */
export type StoryGenerationHandler = (input: StoryGenerationInput) => void | Promise<void>;

/**
 * Story generation state
 * Represents the current state of story generation
 */
export interface StoryGenerationState {
  appState: AppState;
  story: Story | null;
  loadingStatus: string;
  loadingProgress: number;
  error: string | null;
}

/**
 * State transition result
 * Discriminated union for state machine transitions
 */
export type StateTransitionResult =
  | { success: true; newState: AppState }
  | { success: false; error: string; currentState: AppState };

/**
 * App state machine options
 * Configuration for the app state machine hook
 */
export interface AppStateMachineOptions {
  initialAppState: AppState;
  isInitialized: boolean;
  currentAppState: AppState;
  onStateChange: (newState: AppState) => void;
}

/**
 * Story generation mutation result
 * Discriminated union for mutation results
 */
export type StoryGenerationMutationResult =
  | { success: true; story: Story; jobId?: never; error?: never }
  | { success: true; jobId: JobId; story?: never; error?: never }
  | { success: false; error: string; story?: never; jobId?: never };

/**
 * Job status response type
 * Represents the status of an async job
 */
export interface JobStatusResponse {
  jobId: JobId;
  state: 'pending' | 'processing' | 'completed' | 'failed';
  progress?: {
    progress: number;
    message: string;
  };
  result?: {
    success: boolean;
    story?: Story;
    error?: string;
  };
  error?: string;
}
