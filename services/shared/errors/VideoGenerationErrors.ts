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
