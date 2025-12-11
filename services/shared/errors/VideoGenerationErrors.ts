/**
 * Unified Error Types for Video Generation
 * Centralized error handling for the video generation flow
 * 
 * @module services/shared/errors/VideoGenerationErrors
 */

/**
 * Base error class for video generation errors
 */
export class VideoGenerationError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly recoverable: boolean = false,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'VideoGenerationError';
  }
}

/**
 * Audio analysis errors
 */
export class AudioAnalysisError extends VideoGenerationError {
  constructor(message: string, cause?: unknown) {
    super(message, 'AUDIO_ANALYSIS_ERROR', false, cause);
    this.name = 'AudioAnalysisError';
  }
}

/**
 * Story generation errors
 */
export class StoryGenerationError extends VideoGenerationError {
  constructor(message: string, cause?: unknown) {
    super(message, 'STORY_GENERATION_ERROR', false, cause);
    this.name = 'StoryGenerationError';
  }
}

/**
 * Image generation errors
 */
export class ImageGenerationError extends VideoGenerationError {
  constructor(
    message: string,
    public readonly pageIndex?: number,
    cause?: unknown
  ) {
    super(message, 'IMAGE_GENERATION_ERROR', true, cause);
    this.name = 'ImageGenerationError';
  }
}

/**
 * Batch image generation errors
 */
export class BatchImageGenerationError extends VideoGenerationError {
  constructor(
    message: string,
    public readonly failedPages: number[],
    cause?: unknown
  ) {
    super(message, 'BATCH_IMAGE_GENERATION_ERROR', true, cause);
    this.name = 'BatchImageGenerationError';
  }
}

/**
 * Video rendering errors
 */
export class VideoRenderingError extends VideoGenerationError {
  constructor(message: string, cause?: unknown) {
    super(message, 'VIDEO_RENDERING_ERROR', false, cause);
    this.name = 'VideoRenderingError';
  }
}

/**
 * Queue operation errors
 */
export class QueueOperationError extends VideoGenerationError {
  constructor(message: string, cause?: unknown) {
    super(message, 'QUEUE_OPERATION_ERROR', true, cause);
    this.name = 'QueueOperationError';
  }
}

/**
 * Extract error message from unknown error type
 * Unified function for all error extraction across the codebase
 */
export function extractVideoGenerationErrorMessage(error: unknown): string {
  if (error instanceof VideoGenerationError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message);
  }
  return 'Unknown error occurred during video generation';
}

/**
 * Generic error message extraction (alias for broader use)
 * Use this instead of duplicating extractErrorMessage functions
 */
export const extractErrorMessage = extractVideoGenerationErrorMessage;

/**
 * Check if error is recoverable
 */
export function isRecoverableError(error: unknown): boolean {
  if (error instanceof VideoGenerationError) {
    return error.recoverable;
  }
  // Default to non-recoverable for unknown errors
  return false;
}

/**
 * Create error from unknown error type
 */
export function createVideoGenerationError(
  error: unknown,
  context: 'audio' | 'story' | 'image' | 'batch' | 'video' | 'queue' = 'video'
): VideoGenerationError {
  const message = extractVideoGenerationErrorMessage(error);

  switch (context) {
    case 'audio':
      return new AudioAnalysisError(message, error);
    case 'story':
      return new StoryGenerationError(message, error);
    case 'image':
      return new ImageGenerationError(message, undefined, error);
    case 'batch':
      return new BatchImageGenerationError(message, [], error);
    case 'video':
      return new VideoRenderingError(message, error);
    case 'queue':
      return new QueueOperationError(message, error);
    default:
      return new VideoGenerationError(message, 'UNKNOWN_ERROR', false, error);
  }
}

/**
 * Error context information
 */
export interface ErrorContext {
  stage?: string;
  pageIndex?: number;
  storyId?: string;
  operation?: string;
}

/**
 * Create serializable error for server actions
 * Server actions can only return serializable data
 * 
 * @param error - Error to serialize
 * @param context - Optional error context
 * @returns Serializable error object
 */
export function createSerializableError(
  error: unknown,
  context?: ErrorContext
): {
  message: string;
  code: string;
  recoverable: boolean;
  context?: ErrorContext;
} {
  const message = extractVideoGenerationErrorMessage(error);
  let code = 'UNKNOWN_ERROR';
  let recoverable = false;

  if (error instanceof VideoGenerationError) {
    code = error.code;
    recoverable = error.recoverable;
  }

  return {
    message,
    code,
    recoverable,
    context,
  };
}

/**
 * Map server error to client-friendly message
 * Provides user-friendly error messages
 * 
 * @param error - Error object from server
 * @returns User-friendly error message
 */
export function mapServerErrorToClientMessage(error: {
  message: string;
  code: string;
  recoverable?: boolean;
}): string {
  // Map specific error codes to user-friendly messages
  switch (error.code) {
    case 'AUDIO_ANALYSIS_ERROR':
      return 'Failed to analyze audio. Please check your audio file and try again.';
    case 'STORY_GENERATION_ERROR':
      return 'Failed to generate story structure. Please try again.';
    case 'IMAGE_GENERATION_ERROR':
      return 'Failed to generate images. Please try again.';
    case 'BATCH_IMAGE_GENERATION_ERROR':
      return 'Some images failed to generate. The video may have blank frames.';
    case 'VIDEO_RENDERING_ERROR':
      return 'Failed to render video. Please try again.';
    case 'QUEUE_OPERATION_ERROR':
      return 'Service temporarily unavailable. Please try again in a moment.';
    default:
      return error.message || 'An unexpected error occurred. Please try again.';
  }
}
