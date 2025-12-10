/**
 * Centralized Error Handler for Video Generation
 * Provides consistent error handling and transformation across all video generation layers
 */

import { getErrorMessage as getSupabaseErrorMessage } from '@/lib/supabase/errors';
import { VeoValidationError } from '@/lib/veo/errors';
import type { GenerationRequest, GenerationResult } from '../orchestration/types';

/**
 * Error categories for video generation
 */
export enum VideoGenerationErrorCategory {
  VALIDATION = 'validation',
  API = 'api',
  NETWORK = 'network',
  TIMEOUT = 'timeout',
  RATE_LIMIT = 'rate_limit',
  QUOTA = 'quota',
  UNKNOWN = 'unknown',
}

/**
 * Enhanced error information
 */
export interface VideoGenerationErrorInfo {
  message: string;
  category: VideoGenerationErrorCategory;
  originalError?: unknown;
  recoverable: boolean;
  request?: GenerationRequest;
  retryable: boolean;
  retryAfter?: number; // seconds
}

/**
 * Extract error category from error
 */
export function categorizeError(error: unknown): VideoGenerationErrorCategory {
  if (error instanceof VeoValidationError) {
    return VideoGenerationErrorCategory.VALIDATION;
  }

  const errorMessage = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  // Network errors
  if (
    errorMessage.includes('network') ||
    errorMessage.includes('fetch') ||
    errorMessage.includes('connection') ||
    errorMessage.includes('econnrefused') ||
    errorMessage.includes('enotfound')
  ) {
    return VideoGenerationErrorCategory.NETWORK;
  }

  // Timeout errors
  if (
    errorMessage.includes('timeout') ||
    errorMessage.includes('timed out') ||
    errorMessage.includes('deadline exceeded')
  ) {
    return VideoGenerationErrorCategory.TIMEOUT;
  }

  // Rate limit errors
  if (
    errorMessage.includes('rate limit') ||
    errorMessage.includes('too many requests') ||
    errorMessage.includes('429')
  ) {
    return VideoGenerationErrorCategory.RATE_LIMIT;
  }

  // Quota errors
  if (
    errorMessage.includes('quota') ||
    errorMessage.includes('limit exceeded') ||
    errorMessage.includes('insufficient')
  ) {
    return VideoGenerationErrorCategory.QUOTA;
  }

  // API errors
  if (
    errorMessage.includes('api') ||
    errorMessage.includes('invalid') ||
    errorMessage.includes('bad request') ||
    errorMessage.includes('server error') ||
    errorMessage.includes('500') ||
    errorMessage.includes('400')
  ) {
    return VideoGenerationErrorCategory.API;
  }

  return VideoGenerationErrorCategory.UNKNOWN;
}

/**
 * Determine if error is recoverable
 */
export function isRecoverableError(error: unknown): boolean {
  const category = categorizeError(error);
  return [
    VideoGenerationErrorCategory.NETWORK,
    VideoGenerationErrorCategory.TIMEOUT,
    VideoGenerationErrorCategory.RATE_LIMIT,
  ].includes(category);
}

/**
 * Determine if error is retryable
 */
export function isRetryableError(error: unknown): boolean {
  const category = categorizeError(error);
  return [
    VideoGenerationErrorCategory.NETWORK,
    VideoGenerationErrorCategory.TIMEOUT,
    VideoGenerationErrorCategory.RATE_LIMIT,
    VideoGenerationErrorCategory.API, // Some API errors might be transient
  ].includes(category);
}

/**
 * Extract retry-after delay from error (if present)
 */
export function extractRetryAfter(error: unknown): number | undefined {
  if (error instanceof Error && error.message) {
    const retryMatch = error.message.match(/retry[_-]?after[:\s]+(\d+)/i);
    if (retryMatch) {
      return parseInt(retryMatch[1], 10);
    }
  }
  return undefined;
}

/**
 * Get user-friendly error message for video generation
 */
export function getVideoGenerationErrorMessage(error: unknown): string {
  // Use existing error message extraction
  const baseMessage = getSupabaseErrorMessage(error);

  // Enhance with context if needed
  const category = categorizeError(error);

  switch (category) {
    case VideoGenerationErrorCategory.NETWORK:
      return `Network error: ${baseMessage}. Please check your connection and try again.`;
    case VideoGenerationErrorCategory.TIMEOUT:
      return `Request timed out: ${baseMessage}. The operation took too long to complete.`;
    case VideoGenerationErrorCategory.RATE_LIMIT:
      return `Rate limit exceeded: ${baseMessage}. Please wait a moment before trying again.`;
    case VideoGenerationErrorCategory.QUOTA:
      return `Quota exceeded: ${baseMessage}. Please check your usage limits.`;
    case VideoGenerationErrorCategory.VALIDATION:
      return `Validation error: ${baseMessage}. Please check your input and try again.`;
    default:
      return baseMessage;
  }
}

/**
 * Transform error to standardized error info
 */
export function transformVideoGenerationError(
  error: unknown,
  request?: GenerationRequest
): VideoGenerationErrorInfo {
  const category = categorizeError(error);
  const message = getVideoGenerationErrorMessage(error);
  const recoverable = isRecoverableError(error);
  const retryable = isRetryableError(error);
  const retryAfter = extractRetryAfter(error);

  return {
    message,
    category,
    originalError: error,
    recoverable,
    retryable,
    retryAfter,
    request,
  };
}

/**
 * Create a failed generation result from an error
 */
export function createErrorResult(
  error: unknown,
  request?: GenerationRequest
): GenerationResult {
  const errorInfo = transformVideoGenerationError(error, request);
  return {
    success: false,
    error: errorInfo.message,
  };
}

/**
 * Handle error in try-catch blocks with consistent formatting
 */
export function handleGenerationError(error: unknown, request?: GenerationRequest): GenerationResult {
  return createErrorResult(error, request);
}

/**
 * Safe error message extraction (never throws)
 */
export function safeGetErrorMessage(error: unknown): string {
  try {
    return getVideoGenerationErrorMessage(error);
  } catch {
    return 'An unexpected error occurred during video generation';
  }
}

/**
 * Check if error is a validation error
 */
export function isValidationError(error: unknown): error is VeoValidationError {
  return error instanceof VeoValidationError;
}

/**
 * Log error with context for debugging
 */
export function logGenerationError(
  error: unknown,
  context?: {
    request?: GenerationRequest;
    operation?: string;
    userId?: string;
    storyId?: string;
  }
): void {
  const errorInfo = transformVideoGenerationError(error, context?.request);
  
  console.error('[Video Generation Error]', {
    message: errorInfo.message,
    category: errorInfo.category,
    recoverable: errorInfo.recoverable,
    retryable: errorInfo.retryable,
    operation: context?.operation,
    userId: context?.userId,
    storyId: context?.storyId,
    requestType: context?.request?.type,
    error: errorInfo.originalError,
  });
}
