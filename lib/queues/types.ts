import type { Story } from '@/types';
import type { Job } from 'bullmq';

/**
 * Queue name constants
 */
export const QUEUE_NAMES = {
  STORY_GENERATION: 'story-generation',
  VIDEO_PROCESSING: 'video-processing',
} as const;

/**
 * Job type identifiers
 */
export type JobType = 'generate-story-text' | 'generate-story-audio' | 'extend-veo-video' | 'replace-veo-audio' | 'extend-and-replace-audio';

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
 * Video processing job data for extending Veo videos
 */
export interface ExtendVeoVideoJobData extends BaseJobData {
  type: 'extend-veo-video';
  input: {
    videoUri: string; // URI of the original Veo video
    extensionConfig: {
      extensionSeconds: number;
      prompt?: string;
      maxExtensions?: number;
    };
    storyId: string;
    pageNumber?: number;
  };
}

/**
 * Video processing job data for replacing audio in Veo videos
 */
export interface ReplaceVeoAudioJobData extends BaseJobData {
  type: 'replace-veo-audio';
  input: {
    videoUri: string; // URI of the Veo video
    audioId: string; // Story audio ID
    storyId: string;
    pageNumber?: number;
  };
}

/**
 * Video processing job data for extending and replacing audio
 */
export interface ExtendAndReplaceAudioJobData extends BaseJobData {
  type: 'extend-and-replace-audio';
  input: {
    videoUri: string; // URI of the original Veo video
    audioId: string; // Story audio ID
    extensionConfig: {
      extensionSeconds: number;
      prompt?: string;
      maxExtensions?: number;
    };
    storyId: string;
    pageNumber?: number;
  };
}

/**
 * Union type for all video processing job data
 */
export type VideoProcessingJobData = ExtendVeoVideoJobData | ReplaceVeoAudioJobData | ExtendAndReplaceAudioJobData;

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
 * Video processing job progress data
 */
export interface VideoProcessingJobProgress {
  stage: 'extending' | 'extracting' | 'replacing-audio' | 'uploading' | 'complete';
  progress: number; // 0-100
  message?: string;
}

/**
 * Typed job for story generation
 */
export type StoryGenerationJob = Job<StoryGenerationJobData, StoryGenerationJobResult>;

/**
 * Video processing job result interface
 */
export interface VideoProcessingJobResult {
  success: boolean;
  videoUrl?: string;
  error?: string;
  storyId?: string;
  pageNumber?: number;
}

/**
 * Typed job for video processing
 */
export type VideoProcessingJob = Job<VideoProcessingJobData, VideoProcessingJobResult>;

/**
 * Job status response
 */
export interface JobStatusResponse {
  id: string;
  state: 'waiting' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused';
  progress?: StoryGenerationJobProgress;
  result?: StoryGenerationJobResult;
  error?: string;
  createdAt?: number;
  processedAt?: number;
  finishedAt?: number;
}

