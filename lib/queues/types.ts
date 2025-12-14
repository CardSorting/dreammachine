/**
 * Queue Types - Server-Only
 * 
 * ⚠️ IMPORTANT: This module imports from 'bullmq' and should ONLY be used in server-side code
 * (API routes, server actions, server components).
 * 
 * For client-side code (React components, hooks, etc.), use '@/lib/queues/client-types' instead.
 * The client-types module provides the same types and constants without the bullmq dependency.
 * 
 * @example Server-side usage:
 * ```typescript
 * import type { StoryGenerationJobData, JobStatusResponse } from '@/lib/queues/types';
 * import type { StoryGenerationJob } from '@/lib/queues/types';
 * ```
 * 
 * @example Client-side usage:
 * ```typescript
 * import type { JobStatusResponse } from '@/lib/queues/client-types';
 * import { QUEUE_NAMES } from '@/lib/queues/client-types';
 * ```
 * 
 * @module lib/queues/types
 * @server-only
 */

import type { Story } from '@/types';
import type { Job } from 'bullmq';

/**
 * Queue name constants
 */
export const QUEUE_NAMES = {
  STORY_GENERATION: 'story-generation',
  IMAGE_GENERATION: 'image-generation',
} as const;

/**
 * Job type identifiers
 */
export type JobType = 'generate-story-text' | 'generate-story-audio';

/**
 * Base job data interface
 */
export interface BaseJobData {
  userId: string;
  jobId: string;
}

/**
 * Story generation job data for text input
 */
export interface GenerateStoryTextJobData extends BaseJobData {
  type: 'generate-story-text';
  input: {
    text: string;
    context?: string;
    styleId?: string;
  };
}

/**
 * Story generation job data for audio input
 */
export interface GenerateStoryAudioJobData extends BaseJobData {
  type: 'generate-story-audio';
  input: {
    audioBase64: string;
    mimeType: string;
    context?: string;
    styleId?: string;
    audioId?: string; // Reference to stored audio file
  };
}

/**
 * Union type for all story generation job data
 */
export type StoryGenerationJobData = GenerateStoryTextJobData | GenerateStoryAudioJobData;

/**
 * Job result interface
 */
export interface StoryGenerationJobResult {
  success: boolean;
  story?: Story;
  error?: string;
  storyId?: string;
}

/**
 * Job progress data
 */
export interface StoryGenerationJobProgress {
  stage: 'validating' | 'generating' | 'saving' | 'complete';
  progress: number; // 0-100
  message?: string;
}


/**
 * Typed job for story generation
 */
export type StoryGenerationJob = Job<StoryGenerationJobData, StoryGenerationJobResult>;

/**
 * Image generation job data
 */
export interface ImageGenerationJobData extends BaseJobData {
  storyId: string;
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string;
  format: 'square' | 'portrait';
  priority?: 'high' | 'medium' | 'low';
}

/**
 * Image generation job result
 */
export interface ImageGenerationJobResult {
  success: boolean;
  imageUrl?: string;
  imageBase64?: string;
  error?: string;
  pageIndex: number;
}

/**
 * Image generation job progress
 */
export interface ImageGenerationJobProgress {
  stage: 'queued' | 'generating' | 'processing' | 'complete';
  progress: number; // 0-100
  message?: string;
}

/**
 * Typed job for image generation
 */
export type ImageGenerationJob = Job<ImageGenerationJobData, ImageGenerationJobResult>;

/**
 * Job status response
 * Generic type for type-safe result access
 */
export interface JobStatusResponse<TResult = StoryGenerationJobResult | ImageGenerationJobResult> {
  id: string;
  state: 'waiting' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused';
  progress?: StoryGenerationJobProgress | ImageGenerationJobProgress;
  result?: TResult;
  error?: string;
  createdAt?: number;
  processedAt?: number;
  finishedAt?: number;
}

