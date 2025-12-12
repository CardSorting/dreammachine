/**
 * Stage Detection Utility
 * Extracts stage information from progress and status messages
 * Provides stage metadata (icons, colors, descriptions)
 * 
 * @module app/create/utils/stageDetection
 */

import { VideoGenerationStage } from '@/services/video-generation/progress/VideoGenerationProgressReporter';
import { getVideoGenerationConfig } from '@/services/video-generation/config/VideoGenerationConfig';

/**
 * Stage metadata with visual information
 */
export interface StageMetadata {
  stage: VideoGenerationStage;
  name: string;
  description: string;
  color: string;
  iconName: string; // Icon identifier for rendering
  progressRange: {
    min: number;
    max: number;
  };
}

/**
 * Stage metadata configuration
 */
const STAGE_METADATA: Record<VideoGenerationStage, Omit<StageMetadata, 'progressRange'>> = {
  [VideoGenerationStage.AUDIO_ANALYSIS]: {
    stage: VideoGenerationStage.AUDIO_ANALYSIS,
    name: 'Analyzing Audio',
    description: 'Listening to your audio and generating story structure...',
    color: 'blue',
    iconName: 'microphone',
  },
  [VideoGenerationStage.IMAGE_GENERATION]: {
    stage: VideoGenerationStage.IMAGE_GENERATION,
    name: 'Generating Images',
    description: 'Creating beautiful illustrations for your story...',
    color: 'purple',
    iconName: 'image',
  },
  [VideoGenerationStage.VIDEO_RENDERING]: {
    stage: VideoGenerationStage.VIDEO_RENDERING,
    name: 'Rendering Video',
    description: 'Assembling your video with images and audio...',
    color: 'green',
    iconName: 'video',
  },
  [VideoGenerationStage.COMPLETE]: {
    stage: VideoGenerationStage.COMPLETE,
    name: 'Complete',
    description: 'Video generation complete!',
    color: 'green',
    iconName: 'check',
  },
  [VideoGenerationStage.ERROR]: {
    stage: VideoGenerationStage.ERROR,
    name: 'Error',
    description: 'An error occurred during video generation',
    color: 'red',
    iconName: 'error',
  },
};

/**
 * Color mapping for Tailwind classes
 */
const COLOR_CLASSES: Record<string, { bg: string; text: string; border: string; ring: string }> = {
  blue: {
    bg: 'bg-blue-50',
    text: 'text-blue-600',
    border: 'border-blue-200',
    ring: 'ring-blue-500',
  },
  purple: {
    bg: 'bg-purple-50',
    text: 'text-purple-600',
    border: 'border-purple-200',
    ring: 'ring-purple-500',
  },
  green: {
    bg: 'bg-green-50',
    text: 'text-green-600',
    border: 'border-green-200',
    ring: 'ring-green-500',
  },
  red: {
    bg: 'bg-red-50',
    text: 'text-red-600',
    border: 'border-red-200',
    ring: 'ring-red-500',
  },
};

/**
 * Detect stage from progress percentage
 * Uses progress ranges: 0-10% = Audio, 10-50% = Images, 50-100% = Video
 */
export function detectStageFromProgress(progress: number): VideoGenerationStage {
  const config = getVideoGenerationConfig();
  const { progressStages } = config;

  if (progress >= 100) {
    return VideoGenerationStage.COMPLETE;
  }

  if (progress < progressStages.audioAnalysis) {
    return VideoGenerationStage.AUDIO_ANALYSIS;
  }

  if (progress < progressStages.imageGeneration) {
    return VideoGenerationStage.IMAGE_GENERATION;
  }

  if (progress < progressStages.videoRendering) {
    return VideoGenerationStage.VIDEO_RENDERING;
  }

  return VideoGenerationStage.COMPLETE;
}

/**
 * Detect stage from status message
 * Parses keywords like "audio", "image", "video", "rendering"
 */
export function detectStageFromStatus(status: string): VideoGenerationStage | null {
  const lowerStatus = status.toLowerCase();

  if (lowerStatus.includes('audio') || lowerStatus.includes('analyzing') || lowerStatus.includes('listening')) {
    return VideoGenerationStage.AUDIO_ANALYSIS;
  }

  if (lowerStatus.includes('image') || lowerStatus.includes('illustration') || lowerStatus.includes('generating')) {
    return VideoGenerationStage.IMAGE_GENERATION;
  }

  if (lowerStatus.includes('video') || lowerStatus.includes('rendering') || lowerStatus.includes('assembling')) {
    return VideoGenerationStage.VIDEO_RENDERING;
  }

  if (lowerStatus.includes('complete') || lowerStatus.includes('done') || lowerStatus.includes('finished')) {
    return VideoGenerationStage.COMPLETE;
  }

  if (lowerStatus.includes('error') || lowerStatus.includes('failed')) {
    return VideoGenerationStage.ERROR;
  }

  return null;
}

/**
 * Get stage metadata with progress ranges
 */
export function getStageMetadata(stage: VideoGenerationStage): StageMetadata {
  const config = getVideoGenerationConfig();
  const { progressStages } = config;

  const base = STAGE_METADATA[stage];

  let progressRange = { min: 0, max: 0 };

  switch (stage) {
    case VideoGenerationStage.AUDIO_ANALYSIS:
      progressRange = { min: 0, max: progressStages.audioAnalysis };
      break;
    case VideoGenerationStage.IMAGE_GENERATION:
      progressRange = { min: progressStages.audioAnalysis, max: progressStages.imageGeneration };
      break;
    case VideoGenerationStage.VIDEO_RENDERING:
      progressRange = { min: progressStages.imageGeneration, max: progressStages.videoRendering };
      break;
    case VideoGenerationStage.COMPLETE:
      progressRange = { min: 100, max: 100 };
      break;
    case VideoGenerationStage.ERROR:
      progressRange = { min: 0, max: 0 };
      break;
  }

  return {
    ...base,
    progressRange,
  };
}

/**
 * Get color classes for a stage
 */
export function getStageColorClasses(stage: VideoGenerationStage): { bg: string; text: string; border: string; ring: string } {
  const metadata = getStageMetadata(stage);
  return COLOR_CLASSES[metadata.color] || COLOR_CLASSES.blue;
}

/**
 * Detect stage from both progress and status (most reliable)
 * Prefers status message, falls back to progress ranges
 */
export function detectStage(progress: number, status: string): VideoGenerationStage {
  // Try status first (more specific)
  const statusStage = detectStageFromStatus(status);
  if (statusStage) {
    return statusStage;
  }

  // Fall back to progress ranges
  return detectStageFromProgress(progress);
}

