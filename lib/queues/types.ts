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
 * Video processing job data (deprecated - kept for compatibility)
 */
export type VideoProcessingJobData = never;

/**
 * Video processing job result (deprecated - kept for compatibility)
 */
export interface VideoProcessingJobResult {
  success: boolean;
  videoUrl?: string;
  error?: string;
  storyId?: string;
  pageNumber?: number;
}

/**
 * Video processing job progress (deprecated - kept for compatibility)
 */
export interface VideoProcessingJobProgress {
  stage: 'extending' | 'extracting' | 'replacing-audio' | 'uploading' | 'complete';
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
 * Typed job for image generation
 */
export type ImageGenerationJob = Job<ImageGenerationJobData, ImageGenerationJobResult>;

/**
 * Job status response
 */
export interface JobStatusResponse {
  id: string;
  state: 'waiting' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused';
  progress?: StoryGenerationJobProgress | ImageGenerationJobProgress;
  result?: StoryGenerationJobResult | ImageGenerationJobResult;
  error?: string;
  createdAt?: number;
  processedAt?: number;
  finishedAt?: number;
}

