/**
 * Client-safe queue types
 * 
 * This module exports types and constants that can be safely imported
 * in client-side code (React components, hooks, etc.) without bundling
 * server-only dependencies like bullmq.
 * 
 * IMPORTANT: These are client-safe exports. For server-only types that
 * reference bullmq, use lib/queues/types instead.
 * 
 * @module lib/queues/client-types
 */

import type { Story } from '@/types';

/**
 * Queue name constants
 */
export const QUEUE_NAMES = {
  STORY_GENERATION: 'story-generation',
  IMAGE_GENERATION: 'image-generation',
  WORD_TIMING: 'word-timing',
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
 * Word timing job data
 */
export interface WordTimingJobData extends BaseJobData {
  audioId: string; // Storage reference, not blob
  storyId: string;
  audioDuration: number;
  languageCode?: string;
}

/**
 * Word timing job result
 */
export interface WordTimingJobResult {
  success: boolean;
  pages?: Array<{
    transcript: string;
    wordTimings: Array<{
      word: string;
      startTime: number;
      endTime: number;
      confidence?: number;
    }>;
  }>;
  error?: string;
}

/**
 * Word timing job progress
 */
export interface WordTimingJobProgress {
  stage: 'queued' | 'transcribing' | 'processing' | 'complete';
  progress: number; // 0-100
  message?: string;
}

/**
 * Job status response
 * Generic type for type-safe result access
 * 
 * This is the client-safe version that doesn't reference bullmq types
 */
export interface JobStatusResponse<TResult = StoryGenerationJobResult | ImageGenerationJobResult | WordTimingJobResult> {
  id: string;
  state: 'waiting' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused';
  progress?: StoryGenerationJobProgress | ImageGenerationJobProgress | WordTimingJobProgress;
  result?: TResult;
  error?: string;
  createdAt?: number;
  processedAt?: number;
  finishedAt?: number;
}

